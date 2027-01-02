import { unzipSync } from "fflate";
import {
  mkdir,
  readFile,
  writeFile,
  rename,
  stat,
  unlink,
} from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";

const root = process.env.RAICES_GEO_DIR || "geo_data";
const source = "https://download.geonames.org/export/dump/";
async function download(name) {
  const path = join(root, name);
  if (process.argv.includes("--offline")) return readFile(path);
  const cached = await stat(path).catch(() => null);
  const headers = cached
    ? { "If-Modified-Since": cached.mtime.toUTCString() }
    : {};
  const res = await fetch(source + name, {
    headers,
    signal: AbortSignal.timeout(180000),
  });
  if (res.status === 304) return readFile(path);
  if (!res.ok) throw Error(name + " HTTP " + res.status);
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length < 10000) throw Error("Descarga incompleta de " + name);
  if (name.endsWith(".zip") && bytes.subarray(0, 2).toString() !== "PK")
    throw Error("ZIP no válido");
  await writeFile(path + ".tmp", bytes);
  await rename(path + ".tmp", path);
  return bytes;
}
function admin(data) {
  return new Map(
    data
      .toString()
      .trim()
      .split("\n")
      .map((line) => line.split("\t").slice(0, 2)),
  );
}
const regions = new Map(
  Object.entries({
    "ES.51": "Andalucía",
    "ES.52": "Aragón",
    "ES.53": "Canarias",
    "ES.39": "Cantabria",
    "ES.54": "Castilla-La Mancha",
    "ES.55": "Castilla y León",
    "ES.56": "Cataluña",
    "ES.58": "Galicia",
    "ES.59": "País Vasco",
    "ES.60": "Comunidad Valenciana",
    "ES.07": "Islas Baleares",
    "ES.27": "La Rioja",
    "ES.29": "Comunidad de Madrid",
    "ES.31": "Región de Murcia",
    "ES.32": "Navarra",
    "ES.34": "Asturias",
    "ES.57": "Extremadura",
    "ES.CE": "Ceuta",
    "ES.ML": "Melilla",
  }),
);
const fold = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
export async function publish(dir, admin1, admin2, datasets, validate = false) {
  const countries = new Intl.DisplayNames(["es"], { type: "region" });
  const buckets = Array.from({ length: 256 }, () => []);
  const seen = new Set(),
    countryNames = new Map();
  let total = 0;
  for await (const text of datasets) {
    // No se materializa un array con todas las líneas del volcado.
    for (const [line] of text.matchAll(/[^\r\n]+/g)) {
      const [id, name, , , , , feature, , country, , a1, a2, , , population] =
        line.split("\t");
      if (!name || !/^[A-Z]{2}$/.test(country) || seen.has(id)) continue;
      seen.add(id);
      const key = country + "." + a1;
      const region = regions.get(key) || admin1.get(key);
      const province = admin2
        .get(key + "." + a2)
        ?.replace(/^(?:Provincia de |Province of )/i, "");
      if (!countryNames.has(country))
        countryNames.set(country, countries.of(country));
      const label = [
        ...new Set(
          [name, province, region, countryNames.get(country)].filter(Boolean),
        ),
      ].join(", ");
      const q = fold(label);
      const hash = (q.charCodeAt(0) * 31 + q.charCodeAt(1)) % 256;
      const rank =
        (country === "ES" ? 4 : 0) +
        (feature === "P" ? 2 : feature === "A" ? 1 : 0);
      buckets[hash].push([q, label, rank, Number(population) || 0]);
      total++;
    }
  }
  if (!total) throw Error("El índice de lugares está vacío.");
  const version = randomUUID();
  await mkdir(dir, { recursive: true });
  const old = await readFile(join(dir, "current"), "utf8").catch(() => "");
  for (const [i, rows] of buckets.entries()) {
    rows.sort(
      (a, b) => b[2] - a[2] || b[3] - a[3] || a[0].localeCompare(b[0], "es"),
    );
    await writeFile(
      join(dir, version + "-" + i + ".json"),
      JSON.stringify(rows.map(([q, label, rank]) => [q, label, rank >= 4])),
    );
  }
  // Solo cambia el puntero después de comprobar el índice nuevo completo.
  if (validate) await verify(dir, version);
  await writeFile(join(dir, version + ".tmp"), version);
  await rename(join(dir, version + ".tmp"), join(dir, "current"));
  if (/^[a-f0-9-]{36}$/.test(old))
    for (let i = 0; i < 256; i++)
      await unlink(join(dir, old + "-" + i + ".json")).catch(() => {});
  return total;
}
async function* dumps() {
  for (const name of ["ES", "cities500"]) {
    const files = unzipSync(await download(name + ".zip"), {
      filter: (f) => f.name === name + ".txt",
    });
    const bytes = files[name + ".txt"];
    if (!bytes || bytes.length < 1000000)
      throw Error("Volcado incompleto de " + name);
    yield new TextDecoder().decode(bytes);
  }
}
async function verify(dir, version) {
  version ??= await readFile(join(dir, "current"), "utf8");
  if (!/^[a-f0-9-]{36}$/.test(version)) throw Error("Versión no válida");
  let total = 0;
  let international = false;
  const samples = new Set([
    "malaga, andalucia, espana",
    "guaro, malaga, andalucia, espana",
  ]);
  for (let i = 0; i < 256; i++) {
    const rows = JSON.parse(
      await readFile(join(dir, version + "-" + i + ".json"), "utf8"),
    );
    for (const [q, , es] of rows) {
      if ((q.charCodeAt(0) * 31 + q.charCodeAt(1)) % 256 !== i)
        throw Error("Prefijo incorrecto");
      if (es) samples.delete(q);
      else international = true;
      total++;
    }
  }
  if (!international) throw Error("Falta el volcado internacional cities500.");
  if (samples.size)
    throw Error("Faltan lugares en el índice: " + [...samples].join("; "));
  console.log("Índice legible. Málaga y Guaro disponibles. Registros:", total);
}
if (import.meta.main && process.argv.includes("--check")) await verify(root);
else if (import.meta.main) {
  await mkdir(root, { recursive: true });
  const a = admin(await download("admin1CodesASCII.txt"));
  const b = admin(await download("admin2Codes.txt"));
  if (a.size < 1000 || b.size < 10000)
    throw Error("Faltan regiones o provincias");
  console.log(
    "GeoNames CC BY 4.0. Lugares indexados",
    await publish(root, a, b, dumps(), true),
  );
}
