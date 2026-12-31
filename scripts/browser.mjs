import { backend } from "./server.mjs";
const server = backend(".tmp/ui-" + crypto.randomUUID(), 8137, {
  ...process.env,
  REGISTRATION: "true",
  REQUIRE_VERIFICATION: "false",
  APP_URL: "http://127.0.0.1:8137",
  GOOGLE_CLIENT_ID: "",
  GOOGLE_CLIENT_SECRET: "",
  SMTP_HOST: "",
});
process.on("exit", () => server.kill());
import { spawnSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
try {
  for (let i = 0; i < 60; i++) {
    if (await fetch("http://127.0.0.1:8137/api/health").catch(() => null))
      break;
    await wait(100);
  }
  process.exitCode =
    spawnSync(
      process.execPath,
      [
        "node_modules/@playwright/test/cli.js",
        "test",
        ...process.argv.slice(2),
      ],
      { stdio: "inherit" },
    ).status ?? 1;
} finally {
  server.kill();
}
