migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(
    new TextField({
      name: "username",
      min: 3,
      max: 30,
      pattern: "^[a-z0-9áéíóúüñ][a-z0-9áéíóúüñ._-]*$",
    }),
  );
  // Las cuentas anteriores y las de Google pueden quedarse sin alias.
  users.addIndex(
    "idx_users_username",
    true,
    "username COLLATE NOCASE",
    "username != ''",
  );
  users.passwordAuth.identityFields = ["email", "username"];
  app.save(users);
});
