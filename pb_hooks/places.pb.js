routerAdd(
  "POST",
  "/api/raices/places",
  (e) => {
    // El navegador envía el texto ya normalizado. Nunca se usa como ruta.
    const raw = e.requestInfo().body.q;
    const q =
      typeof raw === "string"
        ? raw
            .trim()
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
        : "";
    if (typeof q !== "string" || q.length < 2 || q.length > 180)
      return e.json(200, []);
    const dir = ($os.getenv("RAICES_GEO_DIR") || "geo_data") + "/";
    const hash = (q.charCodeAt(0) * 31 + q.charCodeAt(1)) % 256;
    let rows;
    try {
      const version = toString($os.readFile(dir + "current"));
      if (!/^[a-f0-9-]{36}$/.test(version)) throw Error("Índice no válido");
      rows = JSON.parse(
        toString($os.readFile(dir + version + "-" + hash + ".json")),
      );
      if (!Array.isArray(rows)) throw Error("Índice no válido");
    } catch {
      return e.json(503, { message: "Lugares no disponibles" });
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
