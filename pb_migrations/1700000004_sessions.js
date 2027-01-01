migrate(
  (app) => {
    app
      .db()
      .newQuery(
        "CREATE TABLE raices_sessions (digest TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL)",
      )
      .execute();
    app
      .db()
      .newQuery("CREATE INDEX raices_expiry ON raices_sessions(expires)")
      .execute();
  },
  (app) => {
    app.db().newQuery("DROP TABLE raices_sessions").execute();
  },
);
