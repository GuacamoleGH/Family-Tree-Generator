import { backend } from "./server.mjs";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import PocketBase from "pocketbase";
const url = "http://127.0.0.1:8123";
const dir = ".tmp/test-" + randomUUID();
const env = {
  ...process.env,
  REGISTRATION: "true",
  REQUIRE_VERIFICATION: "false",
  SMTP_HOST: "",
  GOOGLE_CLIENT_ID: "",
  GOOGLE_CLIENT_SECRET: "",
};
async function run(options, check) {
  const server = backend(dir, 8123, { ...env, ...options });
  try {
    for (let i = 0; i < 60; i++) {
      if (
        await fetch(url + "/api/health", {
          signal: AbortSignal.timeout(500),
        }).catch(() => null)
      )
        break;
      await wait(100);
    }
    await check();
  } finally {
    server.kill();
    await wait(300);
  }
}
const a = new PocketBase(url),
  b = new PocketBase(url);
const password = randomUUID();
const signup = async (pb, email) => {
  const u = pb.collection("users");
  await u.create({ email, password, passwordConfirm: password });
  return (await u.authWithPassword(email, password)).record.id;
};
await run({}, async () => {
  const id = await signup(a, "uno@example.com");
  const other = await signup(b, "dos@example.com");
  assert.notEqual(id, other);
  const image = new Blob(
    [
      Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
        "base64",
      ),
    ],
    { type: "image/png" },
  );
  const data = new FormData();
  data.set("image", image, "ejemplo.png");
  data.set("owner", id);
  const p = await a.collection("photos").create(data);
  await assert.rejects(b.collection("photos").create(data));
  await assert.rejects(b.collection("photos").getOne(p.id));
  await assert.rejects(b.collection("users").delete(id));
  const link = a.files.getURL(p, p.image);
  for (const [client, expected] of [
    [null, false],
    [b, false],
    [a, true],
  ]) {
    const res = await fetch(
      link + (client ? "?token=" + (await client.files.getToken()) : ""),
    );
    assert.equal(res.ok, expected);
  }
  await a.collection("users").delete(id);
  await assert.rejects(a.collection("users").authRefresh());
  console.log("OK cuentas, foto protegida y aislamiento");
});
await run(
  {
    REGISTRATION: "false",
    GOOGLE_CLIENT_ID: "fake",
    GOOGLE_CLIENT_SECRET: randomUUID(),
  },
  async () => {
    await assert.rejects(signup(a, "tres@example.com"));
    const u = b.collection("users");
    assert.equal(
      (await u.listAuthMethods()).oauth2.providers[0].name,
      "google",
    );
    await u.authWithPassword("dos@example.com", password);
    let limited = false;
    for (let i = 0; i < 10; i++) {
      try {
        await u.authWithPassword("dos@example.com", "fallo");
      } catch (e) {
        if (e.status === 429) limited = true;
      }
    }
    assert(limited, "No se ha aplicado el límite de intentos");
    console.log("OK registro cerrado, proveedor y límite de acceso");
  },
);
await run({ REQUIRE_VERIFICATION: "true" }, async () => {
  await assert.rejects(
    b.collection("users").authWithPassword("dos@example.com", password),
  );
  console.log("OK verificación obligatoria");
});
