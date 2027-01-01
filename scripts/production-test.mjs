// Simula la etapa final con el binario nativo. Nunca utiliza pb_data ni .env del usuario.
import assert from "node:assert/strict";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { spawnSync, spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { parseEnv } from "node:util";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { chromium } from "@playwright/test";
import { unzipSync } from "fflate";
import PocketBase from "pocketbase";
import { configurationErrors } from "./config.mjs";

const example = parseEnv(readFileSync(".env.example", "utf8"));
const key = randomBytes(16).toString("hex");
const config = {
  ...example,
  PRODUCTION: "true",
  PB_ENCRYPTION_KEY: key,
  SMTP_HOST: "127.0.0.1",
  SMTP_FROM: "test@example.com",
};
assert.deepEqual(configurationErrors(config), []);
assert.equal(example.REGISTRATION, "false");
assert.equal(example.REQUIRE_VERIFICATION, "true");
assert.equal(example.APP_URL, "https://raices.guacamolegh.es");
assert.equal(example.RAICES_PORT, "8192");
assert.equal(example.RAICES_BIND_IP, "127.0.0.1");
for (const name of [
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "PB_ENCRYPTION_KEY",
  "SMTP_PASSWORD",
  "SMTP_USER",
])
  assert.equal(example[name], "");
const invalid = {
  PRODUCTION: ["", "false"],
  APP_URL: [
    "",
    "http://example.com",
    "https://example.com/x",
    "https://example.com/",
    "https://u:p@example.com",
    "https://example.com?x=1",
    "invalida",
  ],
  REGISTRATION: ["True", "0", ""],
  REQUIRE_VERIFICATION: ["1", "yes", ""],
  SMTP_TLS: ["FALSE", "on"],
  TRUST_CLOUDFLARE: ["0", "True"],
  GOOGLE_CLIENT_ID: ["incompleto"],
  GOOGLE_CLIENT_SECRET: [randomUUID()],
  SMTP_HOST: ["", "https://example.com", "localhost:25"],
  SMTP_PORT: ["0", "1e3", "65536", "1.5"],
  SMTP_FROM: ["", "nombre", "a@b@c"],
  SMTP_USER: ["sin-par"],
  SMTP_PASSWORD: [randomUUID()],
  PB_ENCRYPTION_KEY: ["", key.slice(1), key + "a", "$" + key.slice(1)],
  BACKUP_KEEP: ["", "0", "-1", "1.1", "1e2"],
  RAICES_PORT: ["0", "8090:8090", "65536"],
  RAICES_VOLUME: ["", "../data", "carpeta local"],
};
let count = 0;
for (const [name, values] of Object.entries(invalid))
  for (const value of values) {
    const issues = configurationErrors({ ...config, [name]: value });
    assert(
      issues.some((i) => i.includes(name)),
      "Falta validación de " + name,
    );
    count++;
  }
console.log("OK configuración de producción y", count, "casos de error");
mkdirSync(".tmp", { recursive: true });
const cwd = mkdtempSync(".tmp/runtime-");
const exe = process.platform === "win32" ? "pocketbase.exe" : "pocketbase";
for (const path of [
  "dist",
  "pb_hooks",
  "pb_migrations",
  "node_modules/fflate",
  "scripts/production.mjs",
  "scripts/restore.mjs",
  "scripts/config.mjs",
])
  cpSync(path, cwd + "/" + path, { recursive: true });
cpSync(".tools/" + exe, cwd + "/" + exe);
mkdirSync(cwd + "/pb_data");
function check(changes, valid) {
  const env = { ...process.env, ...config, ...changes };
  const child = spawnSync(
    process.execPath,
    ["scripts/production.mjs", "--check"],
    { cwd, env, encoding: "utf8", timeout: 5000 },
  );
  assert.equal(child.status, valid ? 0 : 1);
  assert(
    !(child.stdout + child.stderr).includes(key),
    "Se registró un secreto",
  );
}
check({}, true);
check({ APP_URL: "invalid-" + key, SMTP_PASSWORD: key }, false);
check({ PB_ENCRYPTION_KEY: "" }, false);
assert(!existsSync(cwd + "/pb_data/data.db"));
const addr = "127.0.0.1:8139",
  url = "http://" + addr;
const headers = { "X-Forwarded-Proto": "https" };
const email = "prueba@example.com",
  password = randomUUID();
const pb = new PocketBase(url);
pb.beforeSend = (url, options) => ({
  url,
  options: { ...options, headers: { ...options.headers, ...headers } },
});
async function run(registration, verify) {
  // Solo cambia la dirección de escucha para mantener la prueba en localhost.
  const entry =
    "import {startProduction} from './scripts/production.mjs';const s=startProduction('" +
    addr +
    "'); if(s){process.stdin.once('end',()=>process.emit('SIGTERM'));process.stdin.resume();s.once('exit',()=>process.stdin.destroy())}";
  const child = spawn(process.execPath, ["--input-type=module", "-e", entry], {
    cwd,
    env: {
      ...process.env,
      ...config,
      REGISTRATION: registration,
      REQUIRE_VERIFICATION: "false",
      SMTP_HOST: "",
      SMTP_FROM: "",
    },
  });
  let log = "";
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (chunk) => (log += chunk));
  const closed = once(child, "close");
  try {
    for (
      let i = 0;
      i < 100 && !log.includes("Server started") && child.exitCode === null;
      i++
    )
      await wait(80);
    assert(
      log.includes("Server started"),
      "Falló el arranque en el directorio aislado",
    );
    const health = await fetch(url + "/api/health");
    assert.equal(health.status, 200);
    assert.equal((await health.json()).code, 200);
    assert.equal((await fetch(url + "/")).status, 403);
    assert.equal((await fetch(url + "/_/", { headers })).status, 404);
    const conf = await pb.send("/api/raices/config", {});
    assert.equal(conf.register, registration === "true");
    await verify();
  } finally {
    child.stdin.end();
    const timer = setTimeout(() => child.kill(), 6000);
    await closed;
    clearTimeout(timer);
    assert(
      !log.includes(key) &&
        !log.includes(password) &&
        !log.includes("/_/auth/confirm") &&
        !log.includes("installer/"),
      "Se imprimieron datos sensibles",
    );
  }
}
const users = pb.collection("users");
await run("true", async () => {
  await users.create({
    username: "muestra",
    email,
    password,
    passwordConfirm: password,
  });
  await users.authWithPassword(email, password);
  const tree = {
    me: "uno",
    links: [],
    people: [
      {
        id: "uno",
        name: "Ejemplo",
        status: "unknown",
        sex: "U",
        notes: "Z".repeat(170000),
      },
    ],
  };
  await pb.send("/api/raices/tree", {
    method: "PUT",
    body: { revision: 0, tree },
  });
});
await run("false", async () => {
  await assert.rejects(
    users.create({
      email: "otra@example.com",
      username: "otra",
      password,
      passwordConfirm: password,
    }),
    (e) => e.status === 403,
  );
  await users.authWithPassword(email, password);
  assert.equal((await pb.collection("trees").getFullList()).length, 1);
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    headless: true,
  });
  try {
    const page = await browser.newPage({ extraHTTPHeaders: headers });
    page.setDefaultTimeout(7500);
    const home = await page.goto(url);
    assert.equal(home.status(), 200);
    assert.match(
      home.headers()["content-security-policy"],
      /worker-src 'self' blob:/,
    );
    await page.getByPlaceholder("Tu correo o usuario").fill(email);
    await page.getByPlaceholder("Tu contraseña").fill(password);
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
    await page.getByRole("button", { name: "Importar / Exportar" }).click();
    const file = page.waitForEvent("download");
    await page.getByText("ZIP con fotos").click();
    const data = unzipSync(readFileSync(await (await file).path()));
    assert.equal(
      JSON.parse(new TextDecoder().decode(data["arbol.json"])).people[0].notes
        .length,
      170000,
    );
  } finally {
    await browser.close();
  }
});
writeFileSync(cwd + "/pb_data/.restoring", "");
check({}, false);
console.log(
  "OK arranque, HTTPS, persistencia tras reiniciar, registro cerrado, ZIP grande y bloqueo de restauración incompleta",
);
process.exit(0);
