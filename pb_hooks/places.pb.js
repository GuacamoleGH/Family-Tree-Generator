routerAdd(
  "POST",
  "/api/raices/places",
  (e) => {
    // El navegador envía el texto ya normalizado. Nunca se usa como ruta.
    const q = e.requestInfo().body.q;
    if (typeof q !== "string" || q.length < 2 || q.length > 180)
      return e.json(200, []);
    const dir = ($os.getenv("RAICES_GEO_DIR") || "geo_data") + "/";
    const hash = (q.charCodeAt(0) * 31 + q.charCodeAt(1)) % 256;
    let rows;
    try {
      const version = toString($os.readFile(dir + "current"));
      if (!/^[a-f0-9-]{36}$/.test(version)) return e.json(200, []);
      rows = JSON.parse(
        toString($os.readFile(dir + version + "-" + hash + ".json")),
      );
    } catch {
      return e.json(200, []);
    }
    const matches = [[], [], [], []];
    for (const [key, label, spain] of rows) {
      if (!key.startsWith(q)) continue;
      const i =
        (spain ? 0 : 2) + (key === q || key.startsWith(q + ",") ? 0 : 1);
      if (matches[i].length < 10 && !matches[i].includes(label))
        matches[i].push(label);
    }
    return e.json(200, matches.flat().slice(0, 10));
  },
  $apis.requireAuth("users"),
  $apis.bodyLimit(2048),
);
