import {
  empty,
  fresh,
  full,
  normalize,
  parseDate,
  pairs,
  type Person,
  type Tree,
  type Link,
} from "./model";
type Field = { tag: string; ref: string; value: string; children: Field[] };
const months = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ");
const all = (n: Field | undefined, k: string) =>
  n?.children.filter((c) => c.tag === k) || [];
const get = (n: Field | undefined, k: string) => all(n, k)[0];
const value = (n: Field | undefined, k: string) => get(n, k)?.value || "";
const qualifiers: Record<string, string> = {
  ABT: "hacia",
  CAL: "hacia",
  EST: "hacia",
  BEF: "antes de",
  AFT: "después de",
};
function fromDate(date: string) {
  const a = date.trim().toUpperCase().split(/\s+/);
  const q = qualifiers[a[0]];
  if (q) a.shift();
  const year = a.pop(),
    month = a.length ? months.indexOf(a.pop()!) + 1 : null;
  if (month === 0 || !year || a.length > 1) return "";
  const s =
    (q ? q + " " : "") +
    [a.pop(), month, year.padStart(4, "0")].filter(Boolean).join("/");
  return parseDate(s) ? s : "";
}
function toDate(date: string) {
  const d = parseDate(date);
  if (!d) return "";
  return [
    d.q === "hacia" ? "ABT" : d.q === "antes de" ? "BEF" : d.q ? "AFT" : "",
    d.day,
    months[d.month - 1],
    String(d.year).padStart(4, "0"),
  ]
    .filter(Boolean)
    .join(" ");
}
export function splitSurname(s: string) {
  const tokens = s.trim().replace(/,\s*/g, " ").split(/\s+/);
  const names: string[] = [];
  let prefix = "";
  for (const token of tokens) {
    if (/^(de|del|las?|los|da|do|dos|van|von|el|y|san|santa)$/i.test(token)) {
      prefix += token + " ";
      continue;
    }
    names.push(prefix + token);
    prefix = "";
  }
  if (prefix) names.push(prefix.trim());
  return {
    first: names[0] || "",
    second: names.slice(1).join(" "),
    uncertain: tokens.length > 1,
  };
}
export function decodeGed(bytes: Uint8Array) {
  const encoding =
    bytes[0] === 255 && bytes[1] === 254
      ? "utf-16le"
      : bytes[0] === 254 && bytes[1] === 255
        ? "utf-16be"
        : /1 CHAR ANSI/i.test(new TextDecoder().decode(bytes.slice(0, 2000)))
          ? "windows-1252"
          : "utf-8";
  try {
    return new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch {
    throw Error("Codificación incompatible. Exporta el archivo en UTF-8.");
  }
}
export function importGed(source: string, existing: Person[] = []) {
  const roots: Field[] = [],
    stack: Field[] = [],
    warnings = new Set<string>(),
    unsupported = new Set<string>(),
    review = new Set<string>();
  for (const line of source.replace(/^\uFEFF/, "").split(/\r\n|\n|\r/)) {
    if (!line.trim()) continue;
    const m = line.match(/^(\d+)\s+(?:(@[^@]+@)\s+)?([\w-]+)(?: (.*))?$/);
    if (!m || +m[1] > stack.length)
      throw Error("La estructura de niveles del GEDCOM no es válida.");
    const level = +m[1],
      tag = m[3].toUpperCase();
    const n: Field = { tag, ref: m[2] || "", value: m[4] || "", children: [] };
    stack.length = level;
    if (level && ["CONT", "CONC"].includes(tag)) {
      stack[level - 1].value += (tag === "CONT" ? "\n" : "") + n.value;
    } else if (level) stack[level - 1].children.push(n);
    else roots.push(n);
    stack.push(n);
    if (
      level &&
      ["INDI", "FAM"].includes(stack[0].tag) &&
      !"NAME GIVN SURN SEX BIRT DEAT DATE PLAC FAMC FAMS PEDI ADOP NOTE SNOTE CONT CONC CHIL HUSB WIFE MARR DIV _RAICES _ESTADO _APE1 _APE2"
        .split(" ")
        .includes(tag)
    )
      unsupported.add(tag);
  }
  const version = value(get(roots[0], "GEDC"), "VERS");
  if (
    roots[0]?.tag !== "HEAD" ||
    roots.at(-1)?.tag !== "TRLR" ||
    !/^5\.5\.1$|^7(\.|$)/.test(version)
  )
    throw Error("Selecciona un GEDCOM completo de versión 5.5.1 o 7.");
  if (value(roots[0], "CHAR") === "ANSEL")
    throw Error("Vuelve a exportar en UTF-8 para conservar los acentos.");
  const unescape = (s: string) =>
    version.startsWith("7") ? s.replace(/^@@/gm, "@") : s.replace(/@@/g, "@");
  const t = empty(),
    records = new Map<string, Field>(),
    people = new Map<string, Person>();
  for (const n of roots)
    if (n.ref) {
      if (records.has(n.ref)) throw Error("Identificadores GEDCOM repetidos.");
      records.set(n.ref, n);
      if (!["INDI", "FAM", "SUBM", "NOTE", "SNOTE"].includes(n.tag))
        unsupported.add(n.tag);
    }
  const duplicates: string[] = [],
    seen = new Set(existing.map((p) => normalize(full(p))));
  for (const n of roots.filter((x) => x.tag === "INDI")) {
    if (!n.ref) throw Error("Hay una persona sin identificador.");
    const p = fresh(),
      name = get(n, "NAME"),
      parts = (name?.value || "").split("/");
    p.name = unescape(value(name, "GIVN") || parts[0]).trim();
    if (!p.name) {
      p.name = "Sin nombre";
      warnings.add("Hay personas sin nombre. Se usará «Sin nombre».");
    }
    if (all(n, "NAME").length > 1)
      warnings.add(
        "Solo se conservará el primer nombre registrado de cada persona.",
      );
    const s = splitSurname(unescape(value(name, "SURN") || parts[1] || ""));
    p.first = get(name, "_APE1") ? unescape(value(name, "_APE1")) : s.first;
    p.second = get(name, "_APE2") ? unescape(value(name, "_APE2")) : s.second;
    if (s.uncertain && !get(name, "_APE1")) review.add(p.id);
    const gender = value(n, "SEX");
    p.sex = gender === "F" || gender === "M" ? gender : "U";
    if (gender === "X")
      warnings.add("El sexo X se guardará como sin especificar.");
    p.status =
      get(n, "DEAT") && value(n, "DEAT") !== "N"
        ? "dead"
        : value(n, "_ESTADO") === "alive"
          ? "alive"
          : "unknown";
    for (const [key, tag] of [
      ["birth", "BIRT"],
      ["death", "DEAT"],
    ] as const) {
      const event = get(n, tag),
        date = value(event, "DATE");
      if (date) {
        p[key] = fromDate(date);
        if (!p[key])
          warnings.add("Fecha no compatible en " + full(p) + ": " + date);
      }
      p[key === "birth" ? "birthPlace" : "deathPlace"] = unescape(
        value(event, "PLAC"),
      );
    }
    const notes = [...all(n, "NOTE"), ...all(n, "SNOTE")];
    p.notes = notes
      .map((note) => unescape(records.get(note.value)?.value ?? note.value))
      .join("\n");
    const compare = normalize(full(p));
    if (seen.has(compare)) duplicates.push(full(p));
    seen.add(compare);
    t.people.push(p);
    people.set(n.ref, p);
  }
  if (!t.people.length) throw Error("El archivo no contiene personas.");
  const keys = new Set<string>();
  function link(l: Link) {
    const key =
      l.type === "pair" ? [l.a, l.b].sort().join("=") : l.a + ">" + l.b;
    if (keys.has(key)) {
      warnings.add("Se omitirán vínculos repetidos.");
      return;
    }
    keys.add(key);
    t.links.push(l);
  }
  for (const f of roots.filter((x) => x.tag === "FAM")) {
    const parents = ["HUSB", "WIFE"]
      .map((tag) => ({ tag, p: people.get(value(f, tag)) }))
      .filter((x) => x.p);
    const kind = value(f, "_RAICES");
    if (parents.length === 2 && kind !== "NONE")
      link({
        a: parents[0].p!.id,
        b: parents[1].p!.id,
        type: "pair",
        kind: pairs.includes(kind)
          ? kind
          : get(f, "DIV")
            ? "Divorcio"
            : get(f, "MARR")
              ? "Matrimonio"
              : "Pareja de hecho",
      });
    if (!kind && !get(f, "DIV") && !get(f, "MARR") && parents.length === 2)
      warnings.add(
        "Las parejas sin estado explícito se marcarán como pareja de hecho.",
      );
    if (f.children.some((x) => x.children.length || x.tag === "NOTE"))
      warnings.add(
        "Los detalles de eventos de pareja y notas familiares no se conservarán.",
      );
    for (const c of all(f, "CHIL")) {
      const child = people.get(c.value);
      if (!child || !parents.length) {
        warnings.add("Se omitirán referencias familiares incompletas.");
        continue;
      }
      const ind = records.get(c.value);
      const family = all(ind, "FAMC").find((x) => x.value === f.ref);
      const adoption = all(ind, "ADOP")
        .map((x) => get(x, "FAMC"))
        .find((x) => x?.value === f.ref);
      const role = value(adoption, "ADOP");
      const pedigree = value(family, "PEDI").toUpperCase();
      if (pedigree && !["BIRTH", "ADOPTED"].includes(pedigree))
        warnings.add(
          "Las filiaciones sin equivalencia se marcarán como biológicas.",
        );
      for (const { p, tag } of parents) {
        const adopted = adoption
          ? !role || role === "BOTH" || role === tag
          : pedigree === "ADOPTED";
        link({
          a: p!.id,
          b: child.id,
          type: "parent",
          kind: adopted ? "Adoptiva" : "Biológica",
        });
      }
    }
  }
  if (unsupported.size)
    warnings.add(
      "Etiquetas que no se conservarán: " + [...unsupported].join(", "),
    );
  if (roots.some((n) => n.tag === "OBJE") || unsupported.has("OBJE"))
    warnings.add("Las fotos externas no se descargarán.");
  return { tree: t, version, review, duplicates, warnings: [...warnings] };
}
export function exportGed(t: Tree, version: "5.5.1" | "7.0") {
  const seven = version === "7.0";
  const lines = [
    "0 HEAD",
    ...(seven ? [] : ["1 SOUR RAICES", "1 SUBM @S1@"]),
    "1 GEDC",
    "2 VERS " + version,
  ];
  if (seven) {
    lines.push("1 SCHMA");
    for (const tag of ["_RAICES", "_ESTADO", "_APE1", "_APE2"])
      lines.push(
        "2 TAG " +
          tag +
          " https://github.com/GuacamoleGH/Family-Tree-Generator#" +
          tag.slice(1),
      );
    lines.push("1 SOUR RAICES");
  } else
    lines.push(
      "2 FORM LINEAGE-LINKED",
      "1 CHAR UTF-8",
      "0 @S1@ SUBM",
      "1 NAME Raíces",
    );
  const text = (level: number, tag: string, s: string) => {
    for (const [index, line] of s.replace(/\r/g, "").split("\n").entries()) {
      const escaped = seven
        ? line.replace(/^@/, "@@")
        : line.replace(/@/g, "@@");
      let prefix = index ? level + 1 + " CONT" : level + " " + tag;
      let chunk = "";
      for (const char of escaped) {
        if (!seven && chunk.length >= 100) {
          lines.push(prefix + " " + chunk);
          prefix = level + 1 + " CONC";
          chunk = "";
        }
        chunk += char;
      }
      lines.push(prefix + (chunk ? " " + chunk : ""));
    }
  };
  const refs = new Map(t.people.map((p, i) => [p.id, "@I" + (i + 1) + "@"]));
  const byId = new Map(t.people.map((p) => [p.id, p]));
  type Family = {
    parents: string[];
    kind: string;
    children: Map<string, boolean>;
    ref: string;
  };
  const families = new Map<string, Family>();
  function group(ids: string[], kind = "NONE") {
    const key = [...ids].sort().join(":");
    if (!families.has(key))
      families.set(key, {
        parents: [...ids].sort(
          (a, b) =>
            Number(byId.get(a)!.sex === "F") - Number(byId.get(b)!.sex === "F"),
        ),
        kind,
        children: new Map(),
        ref: "@F" + (families.size + 1) + "@",
      });
    return families.get(key)!;
  }
  const parents = new Map<string, Link[]>();
  for (const l of t.links)
    if (l.type === "pair") group([l.a, l.b], l.kind);
    else {
      if (!parents.has(l.b)) parents.set(l.b, []);
      parents.get(l.b)!.push(l);
    }
  for (const [child, links] of parents)
    for (const kind of ["Biológica", "Adoptiva"]) {
      const ids = links.filter((l) => l.kind === kind).map((l) => l.a);
      for (let i = 0; i < ids.length; i += 2)
        group(ids.slice(i, i + 2)).children.set(child, kind === "Adoptiva");
    }
  for (const p of t.people) {
    lines.push("0 " + refs.get(p.id) + " INDI");
    const surname = [p.first, p.second].filter(Boolean).join(" ");
    text(
      1,
      "NAME",
      p.name.replaceAll("/", " ") + " /" + surname.replaceAll("/", " ") + "/",
    );
    text(2, "GIVN", p.name);
    if (surname) {
      text(2, "SURN", surname);
      text(2, "_APE1", p.first || "");
      text(2, "_APE2", p.second || "");
    }
    lines.push("1 SEX " + p.sex);
    if (p.status === "alive") lines.push("1 _ESTADO alive");
    for (const [tag, date, place] of [
      ["BIRT", p.birth, p.birthPlace],
      ["DEAT", p.death, p.deathPlace],
    ] as const) {
      if (tag === "DEAT" ? p.status !== "dead" : !date && !place) continue;
      lines.push("1 " + tag + (date || place ? "" : " Y"));
      if (date) lines.push("2 DATE " + toDate(date));
      if (place) text(2, "PLAC", place);
    }
    for (const f of families.values()) {
      if (f.parents.includes(p.id)) lines.push("1 FAMS " + f.ref);
      if (f.children.has(p.id)) {
        const adopted = f.children.get(p.id);
        lines.push(
          "1 FAMC " + f.ref,
          "2 PEDI " +
            (seven
              ? adopted
                ? "ADOPTED"
                : "BIRTH"
              : adopted
                ? "adopted"
                : "birth"),
        );
      }
    }
    if (p.notes) text(1, "NOTE", p.notes);
  }
  for (const f of families.values()) {
    lines.push("0 " + f.ref + " FAM", "1 _RAICES " + f.kind);
    if (f.kind === "Matrimonio" || f.kind === "Divorcio")
      lines.push("1 MARR Y");
    if (f.kind === "Divorcio") lines.push("1 DIV Y");
    f.parents.forEach((id, i) =>
      lines.push(
        "1 " +
          (i || (f.parents.length === 1 && byId.get(id)!.sex === "F")
            ? "WIFE"
            : "HUSB") +
          " " +
          refs.get(id),
      ),
    );
    for (const id of f.children.keys()) lines.push("1 CHIL " + refs.get(id));
  }
  return [...lines, "0 TRLR", ""].join("\r\n");
}
