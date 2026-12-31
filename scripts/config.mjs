import { isIP } from "node:net";

// Los mensajes solo contienen nombres de opciones, nunca los valores recibidos.
export function configurationErrors(env) {
  const issues = [];
  const value = (k) => (typeof env[k] === "string" ? env[k] : "");
  const present = (k) => value(k).trim().length > 0;
  const dns = (host) =>
    host.length <= 253 &&
    host
      .split(".")
      .every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label));
  const number = (k, max) =>
    /^[1-9][0-9]*$/.test(value(k)) && Number(value(k)) <= max;
  if (env.PRODUCTION !== "true") issues.push("PRODUCTION debe ser true.");
  for (const key of [
    "REGISTRATION",
    "REQUIRE_VERIFICATION",
    "TRUST_CLOUDFLARE",
    "SMTP_TLS",
  ]) {
    if (!["true", "false"].includes(env[key]))
      issues.push(key + " debe ser true o false.");
  }
  let url;
  try {
    url = new URL(value("APP_URL"));
  } catch {}
  if (
    !url ||
    url.protocol !== "https:" ||
    url.origin !== value("APP_URL") ||
    !dns(url.hostname) ||
    !url.hostname.includes(".") ||
    url.port === "0"
  ) {
    issues.push(
      "APP_URL debe ser un origen HTTPS con dominio, sin credenciales, ruta, parámetros ni barra final.",
    );
  }
  if (!/^[a-zA-Z0-9]{32}$/.test(value("PB_ENCRYPTION_KEY")))
    issues.push(
      "PB_ENCRYPTION_KEY debe tener exactamente 32 caracteres alfanuméricos.",
    );
  if (!number("BACKUP_KEEP", 2147483647))
    issues.push("BACKUP_KEEP debe ser un entero positivo válido.");
  for (const key of ["RAICES_PORT", "SMTP_PORT"])
    if (!number(key, 65535))
      issues.push(key + " debe ser un puerto entre 1 y 65535.");
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]+$/.test(value("RAICES_VOLUME")))
    issues.push(
      "RAICES_VOLUME debe ser un nombre de volumen Docker, sin rutas ni espacios.",
    );
  for (const [a, b] of [
    ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
    ["SMTP_USER", "SMTP_PASSWORD"],
  ]) {
    if ((value(a) || value(b)) && (!present(a) || !present(b)))
      issues.push("Configura " + a + " y " + b + " conjuntamente.");
  }
  for (const key of [
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "SMTP_USER",
    "SMTP_PASSWORD",
  ]) {
    if (
      /[\r\n\0]/.test(value(key)) ||
      (key.startsWith("GOOGLE_") && /\s/.test(value(key)))
    )
      issues.push("Formato no válido en " + key + ".");
  }
  const smtp = ["SMTP_HOST", "SMTP_FROM", "SMTP_USER", "SMTP_PASSWORD"].some(
    (k) => value(k) !== "",
  );
  if (env.REQUIRE_VERIFICATION === "true" || smtp) {
    const host = value("SMTP_HOST");
    if (!isIP(host) && !dns(host))
      issues.push(
        "SMTP_HOST es obligatorio y debe ser un nombre de servidor o IP sin puerto.",
      );
    const sender = value("SMTP_FROM");
    if (!/^[^\s@<>]+@[^\s@<>]+$/.test(sender) || !dns(sender.split("@")[1]))
      issues.push("SMTP_FROM debe ser una dirección de correo válida.");
  }
  return issues;
}
