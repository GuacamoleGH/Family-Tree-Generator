import { backend } from "./server.mjs";
import { restore } from "./restore.mjs";
import { existsSync, writeFileSync } from "node:fs";
import { zipSync } from "fflate";
import { randomUUID, randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import PocketBase from "pocketbase";
const url = "http://127.0.0.1:8126",
  dir = ".tmp/copy-" + randomUUID(),
  target = dir + "-restored";
const env = {
  ...process.env,
  PB_ENCRYPTION_KEY: randomBytes(16).toString("hex"),
  REGISTRATION: "true",
  REQUIRE_VERIFICATION: "false",
  SMTP_HOST: "",
  GOOGLE_CLIENT_ID: "",
  GOOGLE_CLIENT_SECRET: "",
};
const password = randomUUID(),
  adminPass = randomUUID();
const email = "prueba@example.com",
  admin = "backup@example.com";
const file = dir + "/backups/familia.zip";
async function run(path, check) {
  const server = backend(path, 8126, env);
  try {
    for (let i = 0; i < 60; i++) {
      if (
        await fetch(url + "/api/health", {
          signal: AbortSignal.timeout(600),
        }).catch(() => null)
      )
        break;
      await wait(100);
    }
    await check(new PocketBase(url));
  } finally {
    server.kill();
    await wait(300);
  }
}
execFileSync(
  ".tools/pocketbase" + (process.platform === "win32" ? ".exe" : ""),
  [
    "superuser",
    "create",
    admin,
    adminPass,
    "--dir=" + dir,
    "--migrationsDir=pb_migrations",
    "--hooksDir=pb_hooks",
    "--automigrate=false",
    "--encryptionEnv=PB_ENCRYPTION_KEY",
  ],
  { env },
);
const bytes = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);
await run(dir, async (pb) => {
  const account = pb.collection("users");
  const user = await account.create({
    username: "respaldo",
    email,
    password,
    passwordConfirm: password,
  });
  await account.authWithPassword(email, password);
  const form = new FormData();
  form.set("image", new Blob([bytes], { type: "image/png" }), "foto.png");
  form.set("owner", user.id);
  const p = await pb.collection("photos").create(form);
  const tree = {
    people: [
      {
        id: "p",
        name: "Ejemplo",
        status: "unknown",
        sex: "U",
        photo: { id: p.id, file: p.image },
      },
    ],
    links: [],
    me: "p",
  };
  await pb.send("/api/raices/tree", {
    method: "PUT",
    body: { revision: 0, tree },
  });
  await pb.collection("_superusers").authWithPassword(admin, adminPass);
  const settings = await pb.settings.getAll();
  assert.equal(settings.backups.cron, "0 3 * * *");
  assert.equal(settings.backups.cronMaxKeep, 14);
  await pb.backups.create("familia.zip");
  await account.delete(user.id);
  assert.equal((await pb.collection("photos").getFullList()).length, 0);
  assert.equal((await pb.collection("trees").getFullList()).length, 0);
  console.log(
    "OK copia, programación, rotación configurada y borrado en cascada",
  );
});
const invalid = dir + "/invalid.zip";
writeFileSync(
  invalid,
  zipSync({ "data.db": new Uint8Array(0), "../archivo": new Uint8Array(0) }),
);
assert.throws(() => restore(invalid, target), /Ruta/);
assert(!existsSync(target));
writeFileSync(invalid, zipSync({ "data.db": new Uint8Array(0) }));
assert.throws(() => restore(invalid, target + "-bad"), /copia/);
execFileSync(process.execPath, ["scripts/restore.mjs", file, target], {
  stdio: "inherit",
});
assert(!existsSync(target + "/.restoring"));
assert.throws(() => restore(file, target), /vacía/);
await run(target, async (pb) => {
  await pb.collection("users").authWithPassword(email, password);
  const row = (await pb.collection("trees").getFullList())[0];
  const p = JSON.parse(row.state).people[0];
  assert.equal(p.name, "Ejemplo");
  const photo = await pb.collection("photos").getOne(p.photo.id);
  const uri = pb.files.getURL(photo, photo.image, {
    token: await pb.files.getToken(),
  });
  assert.deepEqual(Buffer.from(await (await fetch(uri)).arrayBuffer()), bytes);
  console.log(
    "OK inicio de sesión, árbol y contenido binario de la foto tras la restauración",
  );
});
process.exit(0);
