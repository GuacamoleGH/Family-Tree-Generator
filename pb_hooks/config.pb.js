onBootstrap((e) => {
  e.next();
  const env = $os.getenv;
  const s = e.app.settings();
  s.meta.appURL = env("APP_URL") || "http://127.0.0.1:5173";
  s.meta.appName = "Raíces";
  s.meta.senderName = "Raíces";
  s.meta.senderAddress = env("SMTP_FROM") || "noreply@example.com";
  s.smtp.enabled = !!env("SMTP_HOST");
  s.smtp.host = env("SMTP_HOST");
  s.smtp.port = Number(env("SMTP_PORT") || 587);
  s.smtp.username = env("SMTP_USER");
  s.smtp.password = env("SMTP_PASSWORD");
  s.smtp.tls = env("SMTP_TLS") === "true";
  s.trustedProxy.headers =
    env("TRUST_CLOUDFLARE") === "true" ? ["CF-Connecting-IP"] : [];
  s.logs.maxDays = 0;
  s.rateLimits.enabled = true;
  s.rateLimits.rules = [
    { label: "*:authWithPassword", duration: 60, maxRequests: 8 },
    { label: "*:requestPasswordReset", duration: 300, maxRequests: 4 },
    { label: "*:requestVerification", duration: 300, maxRequests: 5 },
    { label: "users:create", duration: 300, maxRequests: 10 },
    { label: "/api/", duration: 60, maxRequests: 1800 },
  ];
  s.backups.cron = "0 3 * * *";
  s.backups.cronMaxKeep = Number(env("BACKUP_KEEP") || 14);
  e.app.save(s);
});
onRecordCreate((e) => {
  if ($os.getenv("REGISTRATION") === "false")
    throw new ForbiddenError("Registro cerrado");
  e.next();
}, "users");
onRecordAuthRequest((e) => {
  if ($os.getenv("REQUIRE_VERIFICATION") === "true" && !e.record.verified())
    throw new ForbiddenError("Verifica tu correo");
  e.next();
}, "users");
routerAdd("GET", "/api/raices/config", (e) =>
  e.json(200, {
    register: $os.getenv("REGISTRATION") !== "false",
    verify: $os.getenv("REQUIRE_VERIFICATION") === "true",
    google:
      !!$os.getenv("GOOGLE_CLIENT_ID") && !!$os.getenv("GOOGLE_CLIENT_SECRET"),
  }),
);
