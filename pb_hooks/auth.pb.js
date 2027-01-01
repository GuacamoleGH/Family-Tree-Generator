onBootstrap((e) => {
  e.next();
  const u = e.app.findCollectionByNameOrId("users");
  u.oauth2.enabled = false;
  u.oauth2.providers = [];
  u.authRule =
    $os.getenv("REQUIRE_VERIFICATION") === "true" ? "verified = true" : "";
  e.app.save(u);
});
