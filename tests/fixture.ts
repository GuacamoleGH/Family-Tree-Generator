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
