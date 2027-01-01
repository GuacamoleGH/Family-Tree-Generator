// Solo los registros por contraseña. No bloquea cuentas antiguas ni OAuth.
onRecordCreateRequest((e) => {
  const name = e.requestInfo().body.username;
  if (typeof name !== "string" || !name.trim())
    throw new BadRequestError("Escribe tu nombre de usuario.");
  return e.next();
}, "users");

onRecordValidate((e) => {
  e.record.set("username", e.record.getString("username").trim().toLowerCase());
  return e.next();
}, "users");

// Esta ruta solo admite el alias y siempre usa la cuenta autenticada.
routerAdd(
  "PUT",
  "/api/raices/username",
  (e) => {
    const username = e.requestInfo().body.username;
    if (typeof username !== "string" || !username.trim())
      throw new BadRequestError("Escribe tu nombre de usuario.");
    e.auth.set("username", username);
    e.app.save(e.auth);
    return e.json(200, { username: e.auth.getString("username") });
  },
  $apis.requireAuth("users"),
);
