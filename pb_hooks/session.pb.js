// PocketBase valida la firma y la cuenta. Cada dispositivo tiene su plazo propio.
onRecordAuthRequest((e) => {
  const db = e.app.db();
  db.newQuery(
    "DELETE FROM raices_sessions WHERE expires <= unixepoch()",
  ).execute();
  db.newQuery(
    "INSERT OR REPLACE INTO raices_sessions VALUES ({:digest}, {:owner}, unixepoch()+900)",
  )
    .bind({ digest: $security.sha256(e.token), owner: e.record.id })
    .execute();
  return e.next();
}, "users");

routerUse((e) => {
  if (e.auth && e.auth.collection().name === "users") {
    const digest = $security.sha256(e.request.header.get("Authorization"));
    const session = new DynamicModel({ active: 0 });
    e.app
      .db()
      .newQuery(
        "SELECT count(*) AS active FROM raices_sessions WHERE digest={:digest} AND owner={:owner} AND expires > unixepoch()",
      )
      .bind({ digest, owner: e.auth.id })
      .one(session);
    if (!session.active)
      throw new UnauthorizedError("Vuelve a iniciar sesión.");
  }
  return e.next();
});

routerAdd(
  "POST",
  "/api/raices/session",
  (e) => {
    e.app
      .db()
      .newQuery(
        "UPDATE raices_sessions SET expires=unixepoch()+900 WHERE digest={:digest} AND expires > unixepoch()",
      )
      .bind({ digest: $security.sha256(e.request.header.get("Authorization")) })
      .execute();
    return e.noContent(204);
  },
  $apis.requireAuth("users"),
);

routerAdd(
  "DELETE",
  "/api/raices/session",
  (e) => {
    e.app
      .db()
      .newQuery("DELETE FROM raices_sessions WHERE digest={:digest}")
      .bind({ digest: $security.sha256(e.request.header.get("Authorization")) })
      .execute();
    return e.noContent(204);
  },
  $apis.requireAuth("users"),
);
