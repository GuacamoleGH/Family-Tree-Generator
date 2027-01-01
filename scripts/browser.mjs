import { backend } from "./server.mjs";
import { publish } from "./geonames.mjs";
const geo = ".tmp/places-" + crypto.randomUUID();
const place = (id, country) =>
  [
    id,
    "Guaro",
    "",
    "",
    "",
    "",
    "P",
    "PPL",
    country,
    "",
    "51",
    "MA",
    "",
    "",
    "100",
  ].join("\t");
if (!process.env.RAICES_GEO_DIR)
  await publish(
    geo,
    new Map(),
    new Map([["ES.51.MA", "Provincia de Málaga"]]),
    [[place(1, "MX"), place(2, "ES")].join("\n")],
  );
const server = backend(".tmp/ui-" + crypto.randomUUID(), 8137, {
  ...process.env,
  RAICES_GEO_DIR: process.env.RAICES_GEO_DIR || geo,
  REGISTRATION: "true",
  REQUIRE_VERIFICATION: "false",
  APP_URL: "http://127.0.0.1:8137",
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
