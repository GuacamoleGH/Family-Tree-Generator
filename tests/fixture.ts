import { empty, fresh, type Person, type Tree } from "../src/model";
export function complex(count = 30) {
  const t: Tree = empty();
  function add(id: string, sex: Person["sex"] = "U") {
    t.people.push({ ...fresh(), id, name: id, sex });
    return id;
  }
  function parent(a: string, b: string, kind = "Biológica") {
    t.links.push({ a, b, type: "parent", kind });
  }
  function pair(a: string, b: string, kind = "Matrimonio") {
    t.links.push({ a, b, type: "pair", kind });
  }
  t.me = add("yo", "F");
  add("papa", "M");
  add("mama", "F");
  add("hermano", "M");
  add("madrastra", "F");
  add("media", "F");
  pair("papa", "mama", "Divorcio");
  pair("papa", "madrastra");
  for (const who of ["yo", "hermano"]) {
    parent("papa", who);
    parent("mama", who);
  }
  parent("papa", "media");
  parent("madrastra", "media");
  add("abuela", "F");
  parent("abuela", "mama");
  parent("abuela", add("tio", "M"));
  parent("tio", add("prima", "F"));
  pair("prima", "hermano");
  parent("prima", add("sobrino", "M"), "Adoptiva");
  parent("hermano", "sobrino", "Adoptiva");
  let last = "abuela";
  for (let i = 3; i <= 9; i++) {
    parent(add("gen" + i), last);
    last = "gen" + i;
  }
  const seeds = ["media", "yo", "sobrino"];
  for (let i = 0; t.people.length < count; i++) {
    const id = add("p" + i);
    parent(seeds[Math.floor(i / 3)], id);
    seeds.push(id);
  }
  return t;
}

export function portrait({
  greatUncles = false,
  bothGrandparents = false,
} = {}) {
  const t = empty();
  const add = (id: number, name = "Persona " + id) => {
    t.people.push({
      ...fresh(),
      id: String(id),
      name,
      sex: id % 2 ? "F" : "M",
    });
  };
  const parent = (a: number, b: number) =>
    t.links.push({
      type: "parent",
      kind: "Biológica",
      a: String(a),
      b: String(b),
    });
  const pair = (a: number, b: number) =>
    t.links.push({
      type: "pair",
      kind: "Matrimonio",
      a: String(a),
      b: String(b),
    });
  t.me = "1";
  for (let i = 1; i <= 15; i++) {
    add(i);
    if (i > 1) parent(i, i >> 1);
    if (i > 1 && i % 2) pair(i - 1, i);
  }
  for (const i of [16, 19, 22]) {
    add(i);
    add(i + 1);
    add(i + 2);
    pair(i, i + 1);
    const start = i === 16 ? 4 : 6;
    parent(start, i);
    parent(start + 1, i);
    parent(i, i + 2);
    parent(i + 1, i + 2);
  }
  if (greatUncles) {
    // Hermana de la abuela paterna y hermano del abuelo materno.
    const families = [
      [25, 10],
      [32, 12],
    ];
    if (bothGrandparents) families.push([39, 8], [46, 10]);
    for (const [i, start] of families) {
      for (let id = i; id < i + 7; id++) add(id);
      parent(start, i);
      parent(start + 1, i);
      pair(i, i + 1);
      pair(i + 2, i + 3);
      for (const child of [i + 2, i + 4]) {
        parent(i, child);
        parent(i + 1, child);
      }
      for (const grandchild of [i + 5, i + 6]) {
        parent(i + 2, grandchild);
        parent(i + 3, grandchild);
      }
    }
  }
  Object.assign(t.people[0], {
    name: "Aurora del Carmen Alejandra",
    first: "Villanueva de la Sierra",
    second: "Montenegro".repeat(4),
  });
  Object.assign(t.people[8], { birth: "1914", status: "dead" });
  return t;
}

// Una tía abuela con hijos junto a varios hermanos del padre.
export function secondUncles({
  mother = true,
  maternal = true,
  me = "Yo",
} = {}) {
  const t = empty();
  const add = (sex: Person["sex"], ...names: string[]) => {
    for (const name of names)
      t.people.push({ ...fresh(), id: name, name, sex });
  };
  const family = (a: string, b: string, ...children: string[]) => {
    t.links.push({ type: "pair", kind: "Matrimonio", a, b });
    for (const child of children)
      for (const parent of [a, b])
        t.links.push({
          type: "parent",
          kind: "Biológica",
          a: parent,
          b: child,
        });
  };
  t.me = me;
  add("M", "Bisabuelo F", "Bisabuelo B", "Francisco", "Salvador", "Salva");
  add("M", "Óscar", "Rafael", "Padre", "Yo", "Leo", "Mikel", "Ángel");
  add("F", "Bisabuela F", "Bisabuela B", "Micaela", "Isabel", "Ana", "Marisa");
  add("F", "Maite", "Anabel", "Sara", "Akane", "Noemi");
  family("Bisabuelo F", "Bisabuela F", "Francisco");
  family("Bisabuelo B", "Bisabuela B", "Micaela", "Isabel");
  family("Salvador", "Isabel", "Salva", "Marisa");
  family("Francisco", "Micaela", "Maite", "Anabel", "Padre");
  family("Salva", "Ana", "Sara", "Leo");
  family("Óscar", "Maite", "Akane", "Mikel");
  family("Rafael", "Anabel", "Noemi", "Ángel");
  if (!mother) {
    t.links.push({ type: "parent", kind: "Biológica", a: "Padre", b: "Yo" });
    return t;
  }
  add("F", "Madre");
  family("Padre", "Madre", "Yo");
  if (maternal) {
    add("M", "Abuelo materno", "Tío");
    add("F", "Abuela materna");
    family("Abuelo materno", "Abuela materna", "Madre", "Tío");
  }
  return t;
}
