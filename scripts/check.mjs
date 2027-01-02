import { DatabaseSync } from "node:sqlite";
import { backend } from "./server.mjs";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import PocketBase from "pocketbase";
import { publish } from "./geonames.mjs";
import { readFile } from "node:fs/promises";
const url = "http://127.0.0.1:8123";
const dir = ".tmp/test-" + randomUUID();
const geo = dir + "-places";
const sample = "1\tAldea\t\t\t\t\tP\tPPL\tES";
await publish(geo, new Map(), new Map(), [sample]);
const previous = await readFile(geo + "/current", "utf8");
await assert.rejects(
  publish(geo, new Map(), new Map(), [sample], true),
  /cities500/,
);
assert.equal(await readFile(geo + "/current", "utf8"), previous);
const env = {
  ...process.env,
  RAICES_GEO_DIR: dir + "/absent",
  REGISTRATION: "true",
  REQUIRE_VERIFICATION: "false",
  SMTP_HOST: "",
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
  await u.create({
    email,
    username: email.split("@")[0],
    password,
    passwordConfirm: password,
  });
  return (await u.authWithPassword(email, password)).record.id;
};
await run({}, async () => {
  for (const username of [undefined, "   "]) {
    await assert.rejects(
      a.collection("users").create({
        email: "sinusuario@example.com",
        username,
        password,
        passwordConfirm: password,
      }),
      (e) => e.status === 400,
    );
  }
  const id = await signup(a, "uno@example.com");
  const other = await signup(b, "dos@example.com");
  assert.notEqual(id, other);
  await assert.rejects(
    a.send("/api/raices/places", { method: "POST", body: { q: "Mál" } }),
    (e) => e.status === 503 && e.response.message === "Lugares no disponibles",
  );
  const db = new DatabaseSync(dir + "/data.db");
  const ttl = () =>
    db
      .prepare(
        "SELECT expires-unixepoch() AS seconds FROM raices_sessions WHERE owner=?",
      )
      .get(other).seconds;
  assert(ttl() > 895 && ttl() <= 900);
  const advance = (n) =>
    db
      .prepare("UPDATE raices_sessions SET expires=expires-? WHERE owner=?")
      .run(n, other);
  advance(890);
  await b.send("/api/raices/session", { method: "POST" });
  assert(ttl() > 895);
  advance(901);
  await assert.rejects(
    b.collection("trees").getFullList(),
    (e) => e.status === 401,
  );
  await assert.rejects(
    b.send("/api/raices/session", { method: "POST" }),
    (e) => e.status === 401,
  );
  await assert.rejects(
    b.collection("users").authRefresh(),
    (e) => e.status === 401,
  );
  db.close();
  await b.collection("users").authWithPassword("dos@example.com", password);
  console.log("OK caducidad en servidor y renovación a los 15 minutos");
  const rename = (client, username) =>
    client.send("/api/raices/username", {
      method: "PUT",
      body: { username, id: other, email: "ignorar@example.com" },
    });
  await assert.rejects(
    rename(new PocketBase(url), "ajeno"),
    (e) => e.status === 401,
  );
  const alias = await rename(a, "Mi.Rama-1");
  assert.equal(alias.username, "mi.rama-1");
  assert.equal(
    (await a.collection("users").authWithPassword("MI.RAMA-1", password)).record
      .id,
    id,
  );
  assert.equal((await b.collection("users").getOne(other)).username, "dos");
  await assert.rejects(
    rename(b, "mi.rama-1"),
    (e) =>
      e.status === 400 &&
      e.response.data?.username?.code === "validation_not_unique",
  );
  await assert.rejects(
    rename(b, "correo@example.com"),
    (e) => e.status === 400,
  );
  await assert.rejects(
    b.collection("users").create({
      email: "tres@example.com",
      username: "Mi.Rama-1",
      password,
      passwordConfirm: password,
    }),
    (e) => e.status === 400,
  );
  await rename(a, "Árbol_Ñ");
  await assert.rejects(
    a.collection("users").authWithPassword("mi.rama-1", password),
  );
  assert.equal(
    (await a.collection("users").authWithPassword("árbol_ñ", password)).record
      .id,
    id,
  );
  assert.equal(
    (await a.collection("users").authWithPassword("uno@example.com", password))
      .record.id,
    id,
  );
  console.log(
    "OK usuario obligatorio, cambio propio, duplicados, correo y contraseña",
  );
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
  const disallowed = new FormData();
  disallowed.set("owner", id);
  for (const file of [
    new Blob(["texto"], { type: "text/plain" }),
    new Blob([image, new Uint8Array(2097152)], { type: "image/png" }),
  ]) {
    disallowed.set("image", file, "ejemplo.png");
    await assert.rejects(a.collection("photos").create(disallowed), (e) =>
      [400, 413].includes(e.status),
    );
  }
  await assert.rejects(b.collection("photos").delete(p.id));
  const thumb = a.files.getURL(p, p.image, {
    thumb: "160x160",
    token: await b.files.getToken(),
  });
  assert.equal((await fetch(thumb)).ok, false);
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
  const tree = {
    people: ["a", "b", "c"].map((name) => ({
      name,
      id: name,
      sex: "U",
      status: "unknown",
    })),
    me: "a",
    links: [{ a: "a", b: "b", type: "parent", kind: "Biológica" }],
  };
  const save = (client, revision, tree) =>
    client.send("/api/raices/tree", {
      method: "PUT",
      body: { revision, tree },
    });
  await assert.rejects(
    save(new PocketBase(url), 0, tree),
    (e) => e.status === 401,
  );
  const foreign = structuredClone(tree);
  foreign.people[0].photo = { id: p.id, file: p.image };
  await assert.rejects(save(b, 0, foreign), (e) => e.status === 400);
  await save(a, 0, tree);
  const row = (await a.collection("trees").getFullList())[0];
  assert.equal((await b.collection("trees").getFullList()).length, 0);
  await assert.rejects(b.collection("trees").getOne(row.id));
  await assert.rejects(b.collection("trees").update(row.id, { state: "{}" }));
  await assert.rejects(save(a, 0, tree), (e) => e.status === 409);
  for (const edge of [tree.links[0], { ...tree.links[0], a: "b", b: "a" }]) {
    await assert.rejects(
      save(a, 1, { ...tree, links: [...tree.links, edge] }),
      (e) => e.status === 400,
    );
  }
  await a.send("/api/raices/tree", {
    method: "PUT",
    body: { revision: 1, undo: true },
  });
  assert.equal(
    JSON.parse((await a.collection("trees").getOne(row.id)).state).people
      .length,
    0,
  );
  console.log(
    "OK privacidad del árbol, concurrencia, ciclos, duplicados y deshacer",
  );
  await a.collection("users").delete(id);
  await assert.rejects(a.collection("users").authRefresh());
  console.log("OK cuentas, foto protegida y aislamiento");
});
await run(
  {
    REGISTRATION: "false",
  },
  async () => {
    await assert.rejects(signup(a, "tres@example.com"));
    const u = b.collection("users");
    assert.deepEqual((await u.listAuthMethods()).oauth2.providers, []);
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
    console.log("OK registro cerrado, solo contraseña y límite de acceso");
  },
);
await run({ REQUIRE_VERIFICATION: "true" }, async () => {
  await assert.rejects(
    b.collection("users").authWithPassword("dos@example.com", password),
  );
  console.log("OK verificación obligatoria");
});
process.exit(0);
