routerAdd(
  "PUT",
  "/api/raices/tree",
  (e) => {
    const body = e.requestInfo().body;
    const owner = e.auth.id;
    const check = (ok, msg) => {
      if (!ok) throw new BadRequestError("Árbol: " + msg);
    };
    let revision;
    e.app.runInTransaction((app) => {
      const found = app.findRecordsByFilter(
        "trees",
        "owner={:owner}",
        "",
        1,
        0,
        { owner },
      )[0];
      const record = found || new Record(app.findCollectionByNameOrId("trees"));
      revision = record.getInt("revision");
      if (body.revision !== revision)
        throw new ApiError(409, "Recarga la página");
      const old =
        record.getString("state") || '{"people":[],"links":[],"me":""}';
      let state;
      if (body.undo) {
        state = record.getString("previous");
        check(state, "No hay cambios que deshacer.");
      } else {
        const t = body.tree;
        check(
          t && Array.isArray(t.people) && Array.isArray(t.links),
          "Formato incorrecto.",
        );
        const ids = new Map(),
          edges = new Set(),
          degree = new Map();
        for (const p of t.people) {
          check(
            typeof p.id === "string" &&
              /^[a-zA-Z0-9_-]{1,60}$/.test(p.id) &&
              !ids.has(p.id) &&
              typeof p.name === "string" &&
              p.name.trim(),
            "Nombre o identificador incorrecto.",
          );
          for (const field of [
            "first",
            "second",
            "birth",
            "death",
            "birthPlace",
            "deathPlace",
            "notes",
          ])
            check(
              p[field] == null || typeof p[field] === "string",
              "Texto incorrecto.",
            );
          check(
            ["M", "F", "U"].includes(p.sex) &&
              ["alive", "dead", "unknown"].includes(p.status),
            "Ficha incorrecta.",
          );
          if (p.photo) {
            const pic = app.findRecordById("photos", p.photo.id);
            check(
              pic.getString("owner") === owner &&
                pic.getString("image") === p.photo.file,
              "Foto no válida.",
            );
          }
          ids.set(p.id, []);
          degree.set(p.id, 0);
        }
        check(!t.me || ids.has(t.me), "Selecciona una persona válida.");
        for (const l of t.links) {
          check(
            l.a !== l.b && ids.has(l.a) && ids.has(l.b),
            "Vínculo incorrecto.",
          );
          const pair = l.type === "pair";
          check(
            pair
              ? [
                  "Matrimonio",
                  "Pareja de hecho",
                  "Separación",
                  "Divorcio",
                  "Viudedad",
                ].includes(l.kind)
              : l.type === "parent" &&
                  ["Biológica", "Adoptiva"].includes(l.kind),
            "Relación no válida.",
          );
          const key = pair ? [l.a, l.b].sort().join("=") : l.a + ">" + l.b;
          check(!edges.has(key), "Ya existe esa relación.");
          edges.add(key);
          if (!pair) {
            ids.get(l.a).push(l.b);
            degree.set(l.b, degree.get(l.b) + 1);
          }
        }
        // Orden topológico, incluyendo los vínculos recuperables de la papelera.
        const queue = [];
        degree.forEach((v, k) => {
          if (!v) queue.push(k);
        });
        for (let i = 0; i < queue.length; i++)
          for (const child of ids.get(queue[i])) {
            degree.set(child, degree.get(child) - 1);
            if (!degree.get(child)) queue.push(child);
          }
        check(
          queue.length === ids.size,
          "Nadie puede ser su propio antepasado.",
        );
        state = JSON.stringify(t);
      }
      record.set("owner", owner);
      record.set("state", state);
      record.set("previous", body.undo ? "" : old);
      record.set("canUndo", !body.undo);
      record.set("revision", ++revision);
      app.save(record);
    });
    return e.json(200, { revision });
  },
  $apis.requireAuth("users"),
  $apis.bodyLimit(16000000),
);
