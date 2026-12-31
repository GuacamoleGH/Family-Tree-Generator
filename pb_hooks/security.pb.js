routerUse((e) => {
  const path = e.request.url.path;
  const headers = e.response.header();
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  if (path.startsWith("/api/"))
    headers.set("Cache-Control", "private, no-store");
  if ($os.getenv("PRODUCTION") === "true") {
    if (path.startsWith("/_/") || path === "/_") throw new NotFoundError();
    if (
      path !== "/api/health" &&
      e.request.header.get("X-Forwarded-Proto") !== "https"
    )
      throw new ForbiddenError("Se requiere HTTPS.");
    headers.set("Strict-Transport-Security", "max-age=31536000");
    if (!path.startsWith("/api/"))
      headers.set(
        "Content-Security-Policy",
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
      );
  }
  return e.next();
});
onRecordAuthRequest((e) => {
  if ($os.getenv("PRODUCTION") === "true") throw new ForbiddenError();
  return e.next();
}, "_superusers");
