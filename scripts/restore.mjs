import { unzipSync } from "fflate";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  readdirSync,
} from "node:fs";
import { join, dirname } from "node:path";
export function restore(zip, dir) {
  if (existsSync(dir) && readdirSync(dir).length)
    throw Error(
      "La carpeta de destino no está vacía. Se cancela la restauración.",
    );
  const contents = unzipSync(readFileSync(zip));
  if (
    !contents["data.db"] ||
    Buffer.from(contents["data.db"].slice(0, 15)).toString() !==
      "SQLite format 3"
  )
    throw Error("No es una copia de PocketBase.");
  for (const [name, bytes] of Object.entries(contents)) {
    if (
      name.startsWith("/") ||
      name.includes(":") ||
      name.includes("\\") ||
      name.split("/").includes("..")
    )
      throw Error("Ruta de archivo no permitida.");
    if (name.endsWith("/")) continue;
    const target = join(dir, name);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes, { flag: "wx", mode: 0o600 });
  }
  console.log("Restauración completada en", dir);
}
if (import.meta.main)
  restore(
    process.argv[2] || "backups/restore.zip",
    process.argv[3] || "pb_data",
  );
