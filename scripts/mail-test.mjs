import { createServer } from "node:net";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import PocketBase from "pocketbase";
import { backend } from "./server.mjs";
// Buzón SMTP efímero solo de bucle local. No reenvía mensajes.
const mail = [];
const smtp = createServer((socket) => {
  socket.setEncoding("utf8");
  socket.write("220 localhost ESMTP\r\n");
  let buffer = "",
    body = "",
    data = false;
  socket.on("data", (chunk) => {
    buffer += chunk;
    while (buffer.includes("\r\n")) {
      const end = buffer.indexOf("\r\n"),
        line = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      if (data && line !== ".") {
        body += line + "\r\n";
        continue;
      }
      if (data) {
        data = false;
        mail.push(body);
        body = "";
      }
      if (line === "DATA") {
        data = true;
        socket.write("354 go\r\n");
      } else if (line === "QUIT") socket.end("221 bye\r\n");
      else socket.write("250 OK\r\n");
    }
  });
});
await new Promise((resolve) => smtp.listen(0, "127.0.0.1", resolve));
const env = {
  ...process.env,
  SMTP_HOST: "127.0.0.1",
  SMTP_PORT: String(smtp.address().port),
  SMTP_FROM: "mail@example.com",
  SMTP_USER: "",
  SMTP_PASSWORD: "",
  SMTP_TLS: "false",
  REGISTRATION: "true",
  REQUIRE_VERIFICATION: "true",
  PRODUCTION: "true",
  APP_URL: "https://arbol.example.com",
  GOOGLE_CLIENT_ID: "",
  GOOGLE_CLIENT_SECRET: "",
};
const server = backend(".tmp/mail-" + randomUUID(), 8125, env);
const url = "http://127.0.0.1:8125";
async function token(action) {
  for (let i = 0; i < 60 && !mail.length; i++) await wait(100);
  const message = mail.shift() || "";
  const decoded = message.replace(/=\r\n/g, "").replace(/=3D/g, "=");
  const match = decoded.match(
    new RegExp("https://arbol.example.com/#" + action + "/([\\w.-]+)"),
  );
  assert(match, "No se recibió el enlace de " + action);
  return match[1];
}
try {
  for (let i = 0; i < 60; i++) {
    if (
      await fetch(url + "/api/health", {
        signal: AbortSignal.timeout(600),
      }).catch(() => null)
    )
      break;
    await wait(100);
  }
  assert.equal((await fetch(url + "/api/raices/config")).status, 403);
  const headers = { "X-Forwarded-Proto": "https" };
  const res = await fetch(url + "/api/raices/config", { headers });
  assert(res.ok);
  assert.match(res.headers.get("strict-transport-security"), /max-age/);
  assert.equal((await fetch(url + "/_/", { headers })).status, 404);
  const pb = new PocketBase(url);
  pb.beforeSend = (url, options) => ({
    url,
    options: { ...options, headers: { ...options.headers, ...headers } },
  });
  const users = pb.collection("users"),
    email = "local@example.com",
    password = randomUUID();
  await users.create({
    email,
    username: "mi_usuario",
    password,
    passwordConfirm: password,
  });
  await assert.rejects(users.authWithPassword("mi_usuario", password));
  await assert.rejects(users.authWithPassword(email, password));
  await users.requestVerification(email);
  await users.confirmVerification(await token("verificar"));
  await users.authWithPassword(email, password);
  pb.authStore.clear();
  await users.requestPasswordReset(email);
  const next = randomUUID();
  await users.confirmPasswordReset(await token("cambiar"), next, next);
  await assert.rejects(users.authWithPassword(email, password));
  await users.authWithPassword("mi_usuario", next);
  await users.authWithPassword(email, next);
  console.log(
    "OK HTTPS obligatorio, panel bloqueado, verificación y recuperación por SMTP de prueba",
  );
} finally {
  server.kill();
  smtp.close();
}
process.exit(0);
