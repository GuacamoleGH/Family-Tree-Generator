export type Person = {
  id: string;
  name: string;
  first?: string;
  second?: string;
  sex: "M" | "F" | "U";
  status: "alive" | "dead" | "unknown";
  birth?: string;
  birthPlace?: string;
  death?: string;
  deathPlace?: string;
  notes?: string;
  photo?: { id: string; file: string };
  deleted?: boolean;
  placeholder?: boolean;
};
export type Link = {
  type: "parent" | "pair";
  a: string;
  b: string;
  kind: string;
};
export type Tree = { people: Person[]; links: Link[]; me: string };
export type Action =
  "Persona" | "Padre" | "Madre" | "Hermano" | "Pareja" | "Hijo" | "Editar";
export const pairs = [
  "Matrimonio",
  "Pareja de hecho",
  "Separación",
  "Divorcio",
  "Viudedad",
];
export const filiations = ["Biológica", "Adoptiva"];
export const fresh = (): Person => ({
  id: crypto.randomUUID(),
  name: "",
  sex: "U",
  status: "unknown",
});
export const empty = (): Tree => ({ people: [], links: [], me: "" });
export const full = (p: Person) =>
  [p.name, p.first, p.second].filter(Boolean).join(" ");
export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
export function active(t: Tree) {
  const people = t.people.filter((p) => !p.deleted),
    ids = new Set(people.map((p) => p.id));
  return {
    people,
    links: t.links.filter((l) => ids.has(l.a) && ids.has(l.b)),
    me: ids.has(t.me) ? t.me : "",
  };
}
export function family(t: Tree, id: string) {
  const near = t.links.filter((l) => l.a === id || l.b === id);
  const byId = new Map(t.people.map((p) => [p.id, p]));
  const parents = near
    .filter((l) => l.type === "parent" && l.b === id)
    .map((l) => byId.get(l.a)!);
  const partners = near
    .filter((l) => l.type === "pair")
    .map((l) => byId.get(l.a === id ? l.b : l.a)!);
  const biological = near
    .filter((l) => l.type === "parent" && l.b === id && l.kind === "Biológica")
    .map((l) => byId.get(l.a)!);
  return { parents, biological, partners, near, byId };
}
export function reversed(t: Tree, parents: Person[], child?: Person) {
  const mother = parents.find((p) => p.sex === "F"),
    father = parents.find((p) => p.sex === "M");
  if (!mother?.first && !father?.first) return false;
  const matches = new Map<string, number>();
  for (const l of t.links)
    if (l.type === "parent" && parents.some((p) => p.id === l.a))
      matches.set(l.b, (matches.get(l.b) || 0) + 1);
  const ids = new Set(
    [...matches].filter(([, n]) => n === parents.length).map(([id]) => id),
  );
  for (const p of [
    ...(child ? [child] : []),
    ...t.people.filter((p) => ids.has(p.id)),
  ]) {
    if (p.first && p.second && p.first !== p.second) {
      if (p.first === mother?.first || p.second === father?.first) return true;
      if (p.second === mother?.first || p.first === father?.first) return false;
    }
  }
  return false;
}
export function suggest(
  action: Action,
  base: Person | undefined,
  parents: Person[],
  invert = false,
  all = true,
) {
  if (!base) return ["", ""];
  const paternal =
    parents.find((p) => p.sex === "M") ||
    parents.find((p) => p.sex === "U" && !p.placeholder);
  const maternal =
    parents.find((p) => p.sex === "F") ||
    parents.find((p) => p !== paternal && !p.placeholder);
  const alternate =
    !paternal && parents.length > 1
      ? parents.find((p) => p !== maternal && !p.placeholder)
      : undefined;
  let names = [
    paternal?.first || alternate?.first || "",
    maternal?.first || "",
  ];
  if (invert) names.reverse();
  const given = [base.first || "", base.second || ""];
  if (action === "Padre" || action === "Madre")
    return [given[Number((action === "Madre") !== invert)], ""];
  if (action === "Hermano" && all) return given.map((s, i) => s || names[i]);
  return action === "Hijo" || action === "Hermano" ? names : ["", ""];
}
export function parseDate(s = "") {
  const match = normalize(s.trim()).match(
    /^(?:(hacia|antes de|despues de)\s+)?(?:(?:(\d{1,2})[\/.\-])?(\d{1,2})[\/.\-])?(\d{4})$/,
  );
  if (!match) return null;
  const [, q, d, m, y] = match;
  const year = +y,
    month = Number(m),
    day = Number(d);
  const last = month
    ? new Date(Date.UTC(year < 100 ? year + 400 : year, month, 0)).getUTCDate()
    : 31;
  if (!year || (m && (!month || month > 12)) || (d && (!day || day > last)))
    return null;
  const min = year * 10000 + (month || 1) * 100 + (day || 1),
    max = year * 10000 + (month || 12) * 100 + (day || last);
  return {
    q,
    year,
    month: month || 0,
    day: day || 0,
    min: q === "antes de" ? -Infinity : q === "despues de" ? max + 1 : min,
    max: q === "despues de" ? Infinity : q === "antes de" ? min - 1 : max,
  };
}
export function warnings(t: Tree) {
  const byId = new Map(t.people.map((p) => [p.id, p])),
    issues: string[] = [];
  const before = (a?: string, b?: string) =>
    (parseDate(a)?.max ?? Infinity) < (parseDate(b)?.min ?? -Infinity);
  for (const p of t.people)
    if (before(p.death, p.birth))
      issues.push(full(p) + " figura como fallecido antes de nacer.");
  for (const l of t.links)
    if (l.type === "parent") {
      const p = byId.get(l.a)!,
        c = byId.get(l.b)!;
      if (before(c.birth, p.birth))
        issues.push(full(c) + " nació antes que " + full(p) + ".");
    }
  return issues;
}
export function addRelative(
  t: Tree,
  p: Person,
  action: Action,
  base: Person | undefined,
  kind: string,
  parents: Person[],
  options: { couple?: boolean; children?: Person[] } = {},
) {
  if (action === "Editar")
    return { ...t, people: t.people.map((x) => (x.id === p.id ? p : x)) };
  const people = t.people.slice(),
    links = t.links.slice();
  const add = (x: Person) => {
    if (!people.some((y) => y.id === x.id)) people.push(x);
  };
  add(p);
  function parent(a: Person, b: Person, filiation = kind) {
    if (links.some((l) => l.type === "parent" && l.a === a.id && l.b === b.id))
      return;
    if (
      filiation === "Biológica" &&
      links.filter(
        (l) => l.type === "parent" && l.b === b.id && l.kind === "Biológica",
      ).length >= 2
    )
      throw Error(
        "Ya hay dos progenitores biológicos. Revisa los vínculos antes de añadir otro.",
      );
    links.push({ type: "parent", a: a.id, b: b.id, kind: filiation });
  }
  function pair(a: Person, b: Person, kind: string) {
    if (
      links.some(
        (l) =>
          l.type === "pair" &&
          ((l.a === a.id && l.b === b.id) || (l.a === b.id && l.b === a.id)),
      )
    )
      return;
    links.push({ type: "pair", a: a.id, b: b.id, kind });
  }
  if (base) {
    if (action === "Padre" || action === "Madre") {
      const existing = family(t, base.id).biological;
      if (
        kind === "Biológica" &&
        (!missingParents(existing).includes(action) ||
          existing.some((x) => x.id === p.id))
      )
        throw Error("Ya existe ese progenitor.");
      parent(p, base);
      if (
        kind === "Biológica" &&
        existing.length === 1 &&
        options.couple !== false
      )
        pair(existing[0], p, "Pareja de hecho");
    }
    if (action === "Pareja") {
      pair(base, p, kind);
      for (const child of options.children ?? eligibleChildren(t, base, p))
        parent(p, child, "Biológica");
    }
    if (action === "Hermano" && !parents.length) {
      const unknown = {
        ...fresh(),
        name: "Progenitor desconocido",
        placeholder: true,
      };
      add(unknown);
      parent(unknown, base);
      parent(unknown, p);
    } else if (action === "Hijo" || action === "Hermano")
      parents.forEach((a) => parent(a, p));
  }
  return { people, links, me: t.people.length ? t.me : p.id };
}

export function missingParents(parents: Person[]) {
  const actions: ("Padre" | "Madre")[] = [];
  if (parents.length < 2) {
    if (!parents.some((p) => p.sex === "M")) actions.push("Padre");
    if (!parents.some((p) => p.sex === "F")) actions.push("Madre");
  }
  return actions;
}

export function eligibleChildren(t: Tree, base: Person, partner: Person) {
  const children = new Set<string>(),
    excluded = new Set<string>();
  for (const l of t.links)
    if (l.type === "parent") {
      if (l.a === base.id && l.kind === "Biológica") children.add(l.b);
      else if (l.a === partner.id || l.kind === "Biológica") excluded.add(l.b);
    }
  return t.people.filter(
    (p) => p.id !== partner.id && children.has(p.id) && !excluded.has(p.id),
  );
}
export function age(p: Person, today = new Date()) {
  const start = parseDate(p.birth),
    end =
      p.status === "dead"
        ? parseDate(p.death)
        : {
            year: today.getFullYear(),
            month: today.getMonth() + 1,
            day: today.getDate(),
            q: "",
          };
  if (!start || !end || [start.q, end.q].some((q) => q && q !== "hacia"))
    return "";
  const approx = !start.day || !end.day || start.q || end.q;
  const years =
    end.year -
    start.year -
    Number(
      !!start.month &&
        !!end.month &&
        end.month * 100 + (end.day || 31) < start.month * 100 + start.day,
    );
  return years < 0
    ? ""
    : (approx ? "≈ " : "") + years + (years === 1 ? " año" : " años");
}
export function displayDate(value = "", long = false) {
  const d = parseDate(value);
  if (!d?.day || d.q) return value;
  return long
    ? d.day +
        " de " +
        new Intl.DateTimeFormat("es", { month: "long" }).format(
          new Date(2000, d.month - 1, 1),
        ) +
        " de " +
        d.year
    : [d.day, d.month, d.year]
        .map((n, i) => String(n).padStart(i === 2 ? 4 : 2, "0"))
        .join("/");
}
