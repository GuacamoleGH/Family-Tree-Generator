import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
export function backend(dir, port, env = process.env) {
  const bin =
    ".tools/pocketbase" + (process.platform === "win32" ? ".exe" : "");
  const args = [
    "--dir=" + dir,
    "--migrationsDir=pb_migrations",
    "--hooksDir=pb_hooks",
    "--automigrate=false",
    "--publicDir=dist",
  ];
  if (env.PB_ENCRYPTION_KEY) args.push("--encryptionEnv=PB_ENCRYPTION_KEY");
  if (!existsSync(dir + "/data.db"))
    execFileSync(
      bin,
      [
        "superuser",
        "create",
        "local@example.invalid",
        randomBytes(32).toString("hex"),
        ...args,
      ],
      { env, stdio: "inherit" },
    );
  return spawn(
    bin,
    [
      "serve",
      "--http=127.0.0.1:" + port,
      "--origins=" + (env.APP_URL || "http://127.0.0.1:5173"),
      ...args,
    ],
    { env, stdio: "inherit" },
  );
}
