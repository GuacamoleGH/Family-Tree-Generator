import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
const env = process.env;
for (const name of [
  "REGISTRATION",
  "REQUIRE_VERIFICATION",
  "TRUST_CLOUDFLARE",
  "SMTP_TLS",
]) {
  if (!["true", "false"].includes(env[name]))
    throw Error("Revisa la opción " + name);
}
if (env.PRODUCTION !== "true") throw Error("Falta PRODUCTION=true");
const url = new URL(env.APP_URL);
if (url.protocol !== "https:" || url.origin !== env.APP_URL)
  throw Error("APP_URL debe ser el origen HTTPS sin barra final.");
if (!/^[a-zA-Z0-9]{32}$/.test(env.PB_ENCRYPTION_KEY))
  throw Error("Usa una clave alfanumérica de 32 caracteres.");
if (env.REQUIRE_VERIFICATION === "true" && (!env.SMTP_HOST || !env.SMTP_FROM))
  throw Error("Configura el servidor SMTP para verificar el correo.");
if (!Number.isInteger(+env.BACKUP_KEEP) || +env.BACKUP_KEEP < 1)
  throw Error("BACKUP_KEEP debe ser un entero positivo.");
const args = [
  "--automigrate=false",
  "--hooksWatch=false",
  "--publicDir=dist",
  "--encryptionEnv=PB_ENCRYPTION_KEY",
];
if (!existsSync("pb_data/data.db"))
  execFileSync("./pocketbase", [
    "superuser",
    "create",
    "local@example.invalid",
    randomBytes(32).toString("hex"),
    ...args,
  ]);
const server = spawn(
  "./pocketbase",
  ["serve", "--http=0.0.0.0:8090", "--origins=" + url.origin, ...args],
  { stdio: "inherit" },
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => server.kill(signal));
server.on("exit", (code) => process.exit(code ?? 0));
