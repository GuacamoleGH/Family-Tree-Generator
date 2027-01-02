import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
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
    [
      [
        place(1, "MX"),
        place(2, "ES"),
        place(3, "ES").replace("Guaro", "Málaga"),
      ].join("\n"),
    ],
  );
// Cada lote estrena servidor para probar también los límites de acceso reales.
const filters = process.argv.slice(2);
const first = ["chart.spec.ts", "ui.spec.ts"];
const groups = filters.length
  ? [filters]
  : [
      first,
      readdirSync("tests").filter(
        (f) => f.endsWith(".spec.ts") && !first.includes(f),
      ),
    ];
for (const filter of groups) {
  const server = backend(".tmp/ui-" + crypto.randomUUID(), 8137, {
    ...process.env,
    RAICES_GEO_DIR: process.env.RAICES_GEO_DIR || geo,
    REGISTRATION: "true",
    REQUIRE_VERIFICATION: "false",
    APP_URL: "http://127.0.0.1:8137",
    SMTP_HOST: "",
  });
  const stop = () => server.kill();
  process.on("exit", stop);

  try {
    for (let i = 0; i < 60; i++) {
      if (await fetch("http://127.0.0.1:8137/api/health").catch(() => null))
        break;
      await wait(100);
    }
    process.exitCode =
      spawnSync(
        process.execPath,
        ["node_modules/@playwright/test/cli.js", "test", ...filter],
        { stdio: "inherit" },
      ).status ?? 1;
  } finally {
    server.kill();
    process.off("exit", stop);
    await wait(300);
  }
  if (process.exitCode) break;
}
