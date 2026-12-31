migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("avatar");
  users.fields.getByName("password").min = 10;
  users.listRule = null;
  users.viewRule = "id = @request.auth.id";
  users.createRule = "";
  users.updateRule = null;
  users.deleteRule = "id = @request.auth.id";
  users.authAlert.enabled = false;
  users.verificationTemplate.subject = "Verifica tu correo en Raíces";
  users.verificationTemplate.body =
    '<p>Confirma tu cuenta de Raíces.</p><a href="{APP_URL}/#verificar/{TOKEN}">Verificar correo</a>';
  users.resetPasswordTemplate.subject = "Recupera tu cuenta de Raíces";
  users.resetPasswordTemplate.body =
    '<p>Si has solicitado un cambio de contraseña, usa este enlace.</p><a href="{APP_URL}/#cambiar/{TOKEN}">Cambiar contraseña</a>';
  app.save(users);
  const owner = {
    type: "relation",
    name: "owner",
    collectionId: users.id,
    required: true,
    cascadeDelete: true,
    maxSelect: 1,
  };
  const own = '@request.auth.id != "" && owner = @request.auth.id';
  app.save(
    new Collection({
      type: "base",
      name: "trees",
      fields: [
        owner,
        { type: "text", name: "state", required: true, max: 12000000 },
        { type: "number", name: "revision", onlyInt: true },
      ],
      indexes: ["CREATE UNIQUE INDEX idx_trees_owner ON trees (owner)"],
      listRule: own,
      viewRule: own,
    }),
  );
  app.save(
    new Collection({
      type: "base",
      name: "photos",
      fields: [
        owner,
        {
          type: "file",
          name: "image",
          required: true,
          maxSelect: 1,
          maxSize: 2097152,
          mimeTypes: ["image/jpeg", "image/png", "image/webp"],
          protected: true,
          thumbs: ["160x160"],
        },
      ],
      listRule: own,
      viewRule: own,
      createRule: own,
      deleteRule: own,
    }),
  );
});
