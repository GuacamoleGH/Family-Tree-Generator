import { mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { unzipSync } from "fflate";
const hashes = {
  windows_amd64:
    "33a2a1d255cadded77346fc7f5de37dca21ba4bad0d9cae0235a50b3b703d6d9",
  linux_amd64:
    "0e1f609158ed945f809f8a02ae012aa0427129c66ebb63c1aee76f2c0309373f",
  linux_arm64:
    "d22c66ceb67ca92b7d767f36d826e848a276bcfa3c197ead20bf87c42208984f",
  darwin_amd64:
    "970464cfdb8faf0ad57e0b6b806fd85e81f99cb78000a1c9f78cdcb1b36d4b7a",
  darwin_arm64:
    "7f2f7544e9ee5994ab69f84b22a4ab9a3bcfed58c1dad7206d05ebeb753f968b",
};
const win = process.platform === "win32";
const platform =
  (win ? "windows" : process.platform) +
  "_" +
  (process.arch === "x64" ? "amd64" : process.arch);
if (!hashes[platform]) throw Error("Plataforma no admitida");
const file = win ? "pocketbase.exe" : "pocketbase";
const url =
  "https://github.com/pocketbase/pocketbase/releases/download/v0.40.6/pocketbase_0.40.6_" +
  platform +
  ".zip";
const response = await fetch(url);
if (!response.ok) throw Error(response.statusText);
const zip = new Uint8Array(await response.arrayBuffer());
if (createHash("sha256").update(zip).digest("hex") !== hashes[platform])
  throw Error("Hash incorrecto");
mkdirSync(".tools", { recursive: true });
writeFileSync(".tools/" + file, unzipSync(zip)[file], { mode: 0o755 });
