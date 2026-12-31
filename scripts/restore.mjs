import { unzipSync } from "fflate";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  readdirSync,
  lstatSync,
  unlinkSync,
  statfsSync,
} from "node:fs";
import { join, dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

export function restore(zip, dir) {
  if (
    existsSync(dir) &&
    (lstatSync(dir).isSymbolicLink() || readdirSync(dir).length)
  )
    throw Error(
      "La carpeta de destino no está vacía o es un enlace. Se cancela la restauración.",
    );
  const archive = readFileSync(zip);
  // Revisa todo el índice antes de extraer o escribir el primer archivo.
  const names = new Set();
  let bytes = 0;
  unzipSync(archive, {
    filter: ({ name, originalSize }) => {
      const parts = name.replace(/\/$/, "").split("/");
      if (
        parts.some(
          (part) =>
            !part || part === "." || part === ".." || /[\\:\0]/.test(part),
        ) ||
        names.has(name) ||
        parts[0] === ".restoring"
      )
        throw Error("Ruta de archivo no permitida o duplicada.");
      names.add(name);
      bytes += originalSize;
      return false;
    },
  });
  if (!names.has("data.db")) throw Error("No es una copia de PocketBase.");
  if (!Number.isSafeInteger(bytes) || bytes > process.availableMemory())
    throw Error("No hay memoria suficiente para extraer esta copia.");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const disk = statfsSync(dir);
  if (bytes > disk.bavail * disk.bsize)
    throw Error("No hay espacio suficiente para esta copia.");
  const contents = unzipSync(archive);
  if (
    Buffer.from(contents["data.db"].subarray(0, 16)).toString() !==
    "SQLite format 3\0"
  )
    throw Error("No es una copia de PocketBase.");
  const marker = join(dir, ".restoring");
  writeFileSync(marker, "", { flag: "wx", mode: 0o600 });
  for (const [name, data] of Object.entries(contents)) {
    if (name.endsWith("/")) continue;
    const target = join(dir, name);
    mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
    writeFileSync(target, data, { flag: "wx", mode: 0o600 });
  }
  // Si falla la escritura o la comprobación, el marcador bloquea el arranque.
  const db = new DatabaseSync(join(dir, "data.db"), { readOnly: true });
  try {
    if (
      db.prepare("PRAGMA quick_check").get().quick_check !== "ok" ||
      db
        .prepare(
          "SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name IN ('_collections','users','trees','photos')",
        )
        .get().n !== 4
    )
      throw Error("La base no corresponde a una copia íntegra de Raíces.");
  } finally {
    db.close();
  }
  unlinkSync(marker);
  console.log("Restauración de Raíces completada.");
}
if (import.meta.main) {
  try {
    restore(
      process.argv[2] || "backups/restore.zip",
      process.argv[3] || "pb_data",
    );
  } catch (e) {
    console.error(
      "Restauración cancelada.",
      e.code
        ? "Revisa el ZIP, el volumen y los permisos (" + e.code + ")."
        : e.message,
    );
    process.exitCode = 1;
  }
}
