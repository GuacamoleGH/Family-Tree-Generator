import { spawn } from "node:child_process";
import { accessSync, constants, existsSync, readdirSync } from "node:fs";
import { configurationErrors } from "./config.mjs";

const binary =
  process.platform === "win32" ? "./pocketbase.exe" : "./pocketbase";

function checkFiles() {
  accessSync(binary, constants.X_OK);
  for (const path of [
    "dist/index.html",
    "scripts/restore.mjs",
    "pb_hooks/auth.pb.js",
    "pb_hooks/config.pb.js",
    "pb_hooks/security.pb.js",
    "pb_hooks/session.pb.js",
    "pb_hooks/places.pb.js",
    "pb_hooks/tree.pb.js",
    "pb_hooks/username.pb.js",
    "pb_migrations/1700000000_privacy.js",
    "pb_migrations/1700000001_history.js",
    "pb_migrations/1700000002_username.js",
    "pb_migrations/1700000003_bootstrap.js",
    "pb_migrations/1700000004_sessions.js",
  ])
    accessSync(path, constants.R_OK);
  accessSync("pb_data", constants.R_OK | constants.W_OK | constants.X_OK);
}
export function startProduction(listen = "0.0.0.0:8090") {
  const errors = configurationErrors(process.env);
  if (errors.length) {
    console.error(
      "Configuración de producción incorrecta.\n" + errors.join("\n"),
    );
    process.exitCode = 1;
    return;
  }
  try {
    checkFiles();
    if (
      existsSync("pb_data/.restoring") ||
      (!existsSync("pb_data/data.db") && readdirSync("pb_data").length)
    ) {
      console.error(
        "Volumen incompleto. Comprueba la restauración y data.db antes de arrancar.",
      );
      process.exitCode = 1;
      return;
    }
  } catch {
    console.error(
      "Revisa los archivos de la imagen y los permisos de pb_data para el UID 1000.",
    );
    process.exitCode = 1;
    return;
  }
  if (process.argv[2] === "--check") {
    console.log("Configuración y permisos de Raíces válidos.");
    return;
  }
  process.umask(0o077);
  const server = spawn(
    binary,
    [
      "serve",
      "--http=" + listen,
      "--origins=" + process.env.APP_URL,
      "--dir=pb_data",
      "--publicDir=dist",
      "--hooksDir=pb_hooks",
      "--migrationsDir=pb_migrations",
      "--hooksWatch=false",
      "--automigrate=false",
      "--encryptionEnv=PB_ENCRYPTION_KEY",
    ],
    { stdio: "inherit" },
  );
  let stopping = false;
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => {
      stopping = true;
      server.kill(signal);
    });
  server.on("error", () => {
    console.error("No se pudo ejecutar PocketBase.");
    process.exitCode = 1;
  });
  server.on("exit", (code) => {
    process.exitCode = code ?? (stopping ? 0 : 1);
  });
  return server;
}
if (import.meta.main) startProduction();
