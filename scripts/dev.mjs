import { backend } from "./server.mjs";
import { existsSync } from "node:fs";
import { createServer } from "vite";
const local = ".env.development.local";
if (existsSync(local)) process.loadEnvFile(local);
else if (existsSync(".env")) process.loadEnvFile();
if (
  process.env.PRODUCTION === "true" ||
  (!existsSync(local) && process.env.APP_URL?.startsWith("https://"))
) {
  console.error(
    "Hay configuración de producción. Para desarrollo usa .env.development.local con APP_URL=http://127.0.0.1:5173 y ajustes de prueba.",
  );
  process.exit(1);
}
const pb = backend("pb_data", 8090);
process.on("exit", () => pb.kill());
pb.on("exit", (code) => process.exit(code ?? 0));
const server = await createServer();
await server.listen();
server.printUrls();
