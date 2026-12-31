// Evita el instalador público al estrenar un volumen. La contraseña aleatoria
// se genera dentro de PocketBase y nunca se pasa como argumento de un proceso.
migrate((app) => {
  if (app.countRecords("_superusers") !== 0) return;
  const admin = new Record(app.findCollectionByNameOrId("_superusers"));
  admin.set("email", "local@example.invalid");
  admin.setRandomPassword();
  app.save(admin);
});
