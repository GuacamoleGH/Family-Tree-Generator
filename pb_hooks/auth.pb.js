onBootstrap((e) => {
  e.next();
  const u = e.app.findCollectionByNameOrId("users");
  const clientId = $os.getenv("GOOGLE_CLIENT_ID"),
    clientSecret = $os.getenv("GOOGLE_CLIENT_SECRET");
  const enabled = !!clientId && !!clientSecret;
  u.oauth2.enabled = enabled;
  u.oauth2.providers = enabled
    ? [{ name: "google", clientId, clientSecret }]
    : [];
  u.authRule =
    $os.getenv("REQUIRE_VERIFICATION") === "true" ? "verified = true" : "";
  e.app.save(u);
});
