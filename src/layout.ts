import { type Tree, type Person, full, parseDate } from "./model";
export const W = 144,
  H = 172,
  dx = W + 10,
  dy = H + 76;
const branchGap = 34 / dx;
export function lifeYears(p: Person) {
  const birth = parseDate(p.birth)?.year,
    death = parseDate(p.death)?.year;
  if (p.status !== "dead") return String(birth ?? "");
  const status = p.sex === "F" ? "Fallecida" : "Fallecido";
  if (!birth) return death ? status + " en " + death : status;
  return birth + "–" + (death ?? status);
}
const measure =
  typeof document === "undefined"
    ? null
    : document.createElement("canvas").getContext("2d");
export function wrap(text: string, size = 14) {
  if (measure) measure.font = "650 " + size + 'px "Inter Variable", sans-serif';
  const fits = (s: string) =>
    (measure ? measure.measureText(s).width : s.length * size * 0.61) <= W - 24;
  const lines: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/)) {
    const next = line ? line + " " + word : word;
    if (fits(next)) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const c of word) {
      if (line && !fits(line + c)) {
        lines.push(line);
        line = "";
      }
      line += c;
    }
  }
  if (line) lines.push(line);
  return lines;
}
export function nameLines(p: Person) {
  return [
    ...wrap(p.name),
    ...wrap([p.first, p.second].filter(Boolean).join(" ")),
  ];
}
export type NodePos = {
  p: Person;
  x: number;
  y: number;
  height: number;
  members: string[];
};
export type Wire = {
  path: string;
  label: string;
  ids: string[];
  pair: boolean;
  former?: boolean;
  adopted: boolean;
  dot?: [number, number];
};
type Group = {
  members: string[];
  up: Set<Group>;
  rank: number;
  left: number;
};
export type Direction =
  "Ascendientes" | "Descendientes" | "Hermanos" | "Parejas";
export function neighbors(t: Tree) {
  const rel = new Map<string, Record<Direction, Set<string>>>();
  for (const p of t.people)
    rel.set(p.id, {
      Ascendientes: new Set(),
      Descendientes: new Set(),
      Hermanos: new Set(),
      Parejas: new Set(),
    });
  for (const { a, b, type } of t.links) {
    rel.get(a)![type === "pair" ? "Parejas" : "Descendientes"].add(b);
    rel.get(b)![type === "pair" ? "Parejas" : "Ascendientes"].add(a);
  }
  for (const [id, r] of rel)
    for (const parent of r.Ascendientes)
      for (const child of rel.get(parent)!.Descendientes)
        if (child !== id) r.Hermanos.add(child);
  return rel;
}
// «Resto» oculta a quien no queda detrás de ninguna flecha.
export type Fold = [string, Direction | "Resto", string[]?];
// «Yo», su pareja y todos sus antepasados.
export function directLine(rel: ReturnType<typeof neighbors>, me: string) {
  const line = new Set(rel.has(me) ? [me, ...rel.get(me)!.Parejas] : []);
  for (const id of line)
    for (const parent of rel.get(id)!.Ascendientes) line.add(parent);
  return line;
}
// Hermanos que pliega cada flecha lateral. Nunca incluye la línea directa.
export function siblingsBeside(
  g: ReturnType<typeof layout>,
  line: Set<string>,
  id: string,
  left: boolean,
) {
  const x = g.byId.get(id)!.x;
  return [...g.rel.get(id)!.Hermanos].filter(
    (k) => !line.has(k) && g.byId.get(k)!.x < x === left,
  );
}
// Deja solo a «Yo» y a sus padres. Pliega también cada rama por dentro, de modo
// que cada flecha muestre un único paso y no todo lo que hay detrás.
export function parentsOnly(g: ReturnType<typeof layout>, me: string) {
  const own = g.rel.get(me);
  if (!own) return [];
  const keep = new Set([me, ...own.Ascendientes]),
    seen = new Set(keep);
  const folds: Fold[] = [];
  // Cada persona recuerda desde qué pariente se llega a ella.
  type Via = "hijo" | "progenitor" | "pareja";
  const queue: [string, Via][] = [...keep].map((id) => [id, "hijo"]);
  const fresh = (ids: Iterable<string>) => [...ids].filter((k) => !seen.has(k));
  const visit = (ids: string[], via: Via) => {
    for (const id of ids) {
      seen.add(id);
      queue.push([id, via]);
    }
  };
  const add = (id: string, dir: Direction, ids: string[], via: Via) => {
    if (ids.length) folds.push([id, dir, ids]);
    visit(ids, via);
  };
  const families = new Map<string, string[][]>();
  for (const [key, kids] of g.families)
    for (const id of key.split(":"))
      families.set(id, [...(families.get(id) ?? []), kids.map((n) => n.p.id)]);
  for (const [id, via] of queue) {
    const r = g.rel.get(id)!,
      parents = fresh(r.Ascendientes);
    // Un coprogenitor sin vínculo de pareja aparece junto a su hijo.
    if (parents.length < r.Ascendientes.size) visit(parents, "pareja");
    else add(id, "Ascendientes", parents, "hijo");
    if (via !== "progenitor") {
      const siblings = fresh(r.Hermanos),
        x = g.byId.get(id)!.x;
      for (const left of [true, false])
        add(
          id,
          "Hermanos",
          siblings.filter((k) => g.byId.get(k)!.x < x === left),
          "progenitor",
        );
    }
    for (const kids of families.get(id) ?? [])
      add(id, "Descendientes", fresh(kids), "progenitor");
    // Las parejas de tíos y primos aparecen con ellos.
    if (via === "hijo") add(id, "Parejas", fresh(r.Parejas), "pareja");
    else visit(fresh(r.Parejas), "pareja");
  }
  const hidden = hiddenNodes(g.rel, folds);
  const rest = [...g.rel.keys()].filter((k) => !keep.has(k) && !hidden.has(k));
  if (rest.length) folds.push([me, "Resto", rest]);
  return folds;
}
export function hiddenNodes(rel: ReturnType<typeof neighbors>, folds: Fold[]) {
  // Solo los vínculos dibujados mantienen conectada una rama.
  function reachable(start: string, blocked: Set<string>) {
    const seen = new Set([start]);
    for (const id of seen) {
      const r = rel.get(id)!;
      for (const links of [r.Ascendientes, r.Descendientes, r.Parejas])
        for (const k of links) if (!blocked.has(k)) seen.add(k);
    }
    return seen;
  }
  const hidden = new Set<string>();
  for (const [id, dir, targets] of folds) {
    const r = rel.get(id);
    if (!r || hidden.has(id)) continue;
    if (dir === "Resto") {
      for (const k of targets!) hidden.add(k);
      continue;
    }
    const before = reachable(id, hidden);
    for (const k of targets ?? r[dir]) if (r[dir].has(k)) hidden.add(k);
    if (dir === "Ascendientes") {
      // Un matrimonio entre primos puede dar acceso a la misma rama por otra vía.
      const ancestors = new Set(r.Ascendientes),
        collateral = new Set(r.Hermanos);
      for (const person of ancestors) {
        hidden.add(person);
        for (const parent of rel.get(person)!.Ascendientes)
          ancestors.add(parent);
      }
      for (const person of collateral) {
        if (person === id) continue;
        hidden.add(person);
        for (const child of rel.get(person)!.Descendientes)
          collateral.add(child);
      }
    }
    const after = reachable(id, hidden);
    for (const k of before) if (!after.has(k)) hidden.add(k);
  }
  return hidden;
}
// Tras editar el árbol, descarta los pliegues que ya no ocultan a nadie.
export function liveFolds(rel: ReturnType<typeof neighbors>, folds: Fold[]) {
  return folds.filter(
    ([id, dir, ids]) =>
      rel.has(id) &&
      (!ids ||
        ids.some((k) =>
          dir === "Resto" ? rel.has(k) : rel.get(id)![dir].has(k),
        )),
  );
}
// Abre solo los pliegues que impiden ver a una persona.
export function reveal(
  rel: ReturnType<typeof neighbors>,
  folds: Fold[],
  id: string,
) {
  const kept: Fold[] = [];
  for (const f of folds)
    if (!hiddenNodes(rel, [...kept, f]).has(id)) kept.push(f);
  return kept;
}
export function foldedLayout(
  t: Tree,
  hidden: Set<string>,
  original = neighbors(t),
) {
  return layout(
    {
      ...t,
      people: t.people.filter((p) => !hidden.has(p.id)),
      links: t.links.filter((l) => !hidden.has(l.a) && !hidden.has(l.b)),
    },
    original,
  );
}
export function layout(t: Tree, original?: ReturnType<typeof neighbors>) {
  // La geometría no depende del orden de inserción ni del sentido de las parejas.
  const people = new Map(t.people.map((p) => [p.id, p]));
  const compare = (a: string, b: string) => {
    const p = people.get(a)!,
      q = people.get(b)!;
    return (
      "MFU".indexOf(p.sex) - "MFU".indexOf(q.sex) ||
      full(p).localeCompare(full(q), "es") ||
      a.localeCompare(b)
    );
  };
  t = {
    ...t,
    people: [...t.people].sort((a, b) => compare(a.id, b.id)),
    links: t.links
      .map((l) =>
        l.type === "pair" && compare(l.a, l.b) > 0
          ? { ...l, a: l.b, b: l.a }
          : l,
      )
      .sort((a, b) => compare(a.a, b.a) || compare(a.b, b.b)),
  };
  const rel = neighbors(t);
  const groups = new Map<string, Group>();
  for (const p of t.people)
    groups.set(p.id, {
      members: [p.id],
      up: new Set(),
      rank: 0,
      left: 0,
    });
  // Solo se agrupan parejas o coprogenitores si pueden compartir generación.
  function reaches(from: Group, to: Group) {
    const seen = new Set([from]);
    for (const g of seen)
      for (const id of g.members)
        for (const p of rel.get(id)!.Ascendientes) {
          const parent = groups.get(p)!;
          if (parent === to) return true;
          seen.add(parent);
        }
    return false;
  }
  function join(a: string, b: string) {
    const x = groups.get(a)!,
      y = groups.get(b)!;
    if (x === y || reaches(x, y) || reaches(y, x)) return;
    if (x.members[0] === a && x.members.length > 1)
      x.members.unshift(...y.members);
    else x.members.push(...y.members);
    for (const id of y.members) groups.set(id, x);
  }
  for (const l of t.links) if (l.type === "pair") join(l.a, l.b);
  for (const r of rel.values()) {
    const parents = [...r.Ascendientes].sort(compare);
    for (const p of parents.slice(1)) join(parents[0], p);
  }
  const blocks = [...new Set(groups.values())];
  const outgoing = new Map(blocks.map((g) => [g, new Set<Group>()]));
  for (const l of t.links)
    if (l.type === "parent") {
      const a = groups.get(l.a)!,
        b = groups.get(l.b)!;
      b.up.add(a);
      outgoing.get(a)!.add(b);
    }
  const roots = blocks.filter((g) => !g.up.size);
  const order = roots.slice(),
    remaining = new Map(blocks.map((g) => [g, g.up.size]));
  for (let i = 0; i < order.length; i++) {
    const g = order[i];
    for (const kid of outgoing.get(g)!) {
      kid.rank = Math.max(kid.rank, g.rank + 1);
      const left = remaining.get(kid)! - 1;
      remaining.set(kid, left);
      if (!left) {
        order.push(kid);
      }
    }
  }
  // Acerca cada rama corta a sus hijos aunque la otra tenga más generaciones.
  const rows: Group[][] = [];
  for (const g of order.slice().reverse()) {
    const children = [...outgoing.get(g)!];
    if (children.length) g.rank = Math.min(...children.map((c) => c.rank)) - 1;
  }
  // Los hermanos comparten generación aunque alguno no tenga hijos. Si un
  // matrimonio entre generaciones lo impide, se conserva el cálculo anterior.
  const placed = new Set<Group>();
  for (const start of order) {
    if (placed.has(start)) continue;
    const generation = new Map([[start, 0]]);
    let consistent = true;
    for (const [g, rank] of generation)
      for (const [near, step] of [
        [g.up, -1],
        [outgoing.get(g)!, 1],
      ] as const)
        for (const other of near) {
          const known = generation.get(other);
          if (known === undefined) generation.set(other, rank + step);
          else if (known !== rank + step) consistent = false;
        }
    const first = Math.min(...generation.values());
    for (const [g, rank] of generation) {
      placed.add(g);
      if (consistent) g.rank = rank - first;
    }
  }
  for (const g of order.slice().reverse()) (rows[g.rank] ??= []).push(g);
  const pos = (id: string) => {
    const g = groups.get(id)!;
    return g.left + g.members.indexOf(id);
  };
  const average = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  // Conserva la línea directa aunque el plegado oculte la ficha «Yo».
  const lineage = original ?? rel;
  const ancestors = new Set(lineage.get(t.me)?.Ascendientes);
  // Con pareja, separa también a los hermanos propios de la familia política.
  const partners = lineage.get(t.me)?.Parejas;
  if (partners?.size) for (const id of [t.me, ...partners]) ancestors.add(id);
  for (const id of ancestors)
    for (const parent of lineage.get(id)!.Ascendientes) ancestors.add(parent);
  const direct = new Set(
    blocks.filter((g) => g.members.some((id) => ancestors.has(id))),
  );
  const branches = new Map<
    Group,
    { anchor: Group; side: number; family?: Group }
  >();
  const childOnLine = new Map<Group, { group: Group; side: number }>();
  const hasNiecesOrNephews = (id: string) =>
    [...lineage.get(id)!.Hermanos].some(
      (sibling) => lineage.get(sibling)!.Descendientes.size,
    );
  // Desde los padres hacia arriba, orienta hacia fuera la rama con descendencia.
  for (const anchor of order.slice().reverse()) {
    if (!direct.has(anchor)) continue;
    const parents = anchor.members.filter((id) => ancestors.has(id));
    const child = childOnLine.get(anchor);
    if (child && parents.length === 2 && anchor.members.length === 2) {
      const outer = child.side < 0 ? 0 : 1;
      if (
        hasNiecesOrNephews(parents[1 - outer]) &&
        !hasNiecesOrNephews(parents[outer])
      ) {
        anchor.members.reverse();
        parents.reverse();
      }
    }
    for (const [i, id] of parents.entries()) {
      // Con un solo progenitor conocido, su familia sigue en el mismo lado.
      const side =
        parents.length === 1
          ? (child?.side ?? (anchor.members[0] === id ? -1 : 1))
          : i === 0
            ? -1
            : 1;
      // Si ambos abuelos tienen sobrinos, las dos familias deben quedar
      // al exterior del mismo progenitor, sin invadir la otra rama.
      const siblingSide = child && hasNiecesOrNephews(id) ? child.side : side;
      for (const parent of rel.get(id)!.Ascendientes)
        childOnLine.set(groups.get(parent)!, { group: anchor, side });
      for (const sibling of rel.get(id)!.Hermanos) {
        const group = groups.get(sibling)!;
        if (
          group.rank === anchor.rank &&
          !direct.has(group) &&
          !branches.has(group)
        )
          branches.set(group, { anchor, side: siblingSide });
      }
    }
  }
  // Mantén a los hijos de los tíos abuelos más lejos del centro que a los tíos,
  // incluso si una de las familias tiene muchos más descendientes que la otra.
  for (const [group, { anchor, side }] of branches) {
    const child = childOnLine.get(anchor)?.group;
    if (!child) continue;
    for (const kid of outgoing.get(group)!)
      if (kid.rank === child.rank && !direct.has(kid) && !branches.has(kid))
        branches.set(kid, {
          anchor: child,
          side: side + Math.sign(side),
          family: group,
        });
  }
  // Ordena por la ficha concreta del hijo (también dentro de una pareja).
  // Agrupa los bloques contiguos que se solaparían y desplázalos juntos.
  function align(row: Group[], dir: "Ascendientes" | "Descendientes") {
    const desired = new Map<Group, number>();
    for (const g of row) {
      const anchors = g.members.flatMap((id, i) => {
        const ids = [...rel.get(id)![dir]];
        return ids.length ? [average(ids.map(pos)) - i] : [];
      });
      desired.set(g, anchors.length ? average(anchors) : g.left);
    }
    const center = (g: Group) => desired.get(g)! + (g.members.length - 1) / 2;
    row.sort((a, b) => {
      const left = branches.get(a),
        right = branches.get(b);
      return (
        center(left?.anchor ?? a) - center(right?.anchor ?? b) ||
        (left?.side ?? 0) - (right?.side ?? 0) ||
        (left?.family?.left ?? 0) - (right?.family?.left ?? 0) ||
        center(a) - center(b)
      );
    });
    // Deja un hueco mayor al cambiar de familia entre los tíos segundos
    // o al pasar de estos a los hermanos del progenitor.
    const widths = row.map((g, i) => {
      const family = branches.get(g)?.family;
      const next = branches.get(row[i + 1])?.family;
      return g.members.length + branchGap + (family !== next ? 48 / dx : 0);
    });
    let offset = 0;
    const runs: { start: number; sum: number; n: number }[] = [];
    for (const [i, g] of row.entries()) {
      const run = { start: i, sum: desired.get(g)! - offset, n: 1 };
      offset += widths[i];
      while (runs.length) {
        const prev = runs.at(-1)!;
        if (prev.sum / prev.n <= run.sum / run.n) break;
        runs.pop();
        run.start = prev.start;
        run.sum += prev.sum;
        run.n += prev.n;
      }
      runs.push(run);
    }
    offset = 0;
    for (const run of runs)
      for (let j = run.start; j < run.start + run.n; j++) {
        row[j].left = offset + run.sum / run.n;
        offset += widths[j];
      }
  }
  for (const row of rows) if (row) align(row, "Ascendientes");
  for (let pass = 0; pass < 4; pass++) {
    for (let i = rows.length - 2; i >= 0; i--)
      if (rows[i]) align(rows[i], "Descendientes");
    for (const row of rows) if (row) align(row, "Ascendientes");
  }
  // Las parejas se desplazan como bloque incluso si ambas tienen antepasados.
  for (let i = rows.length - 2; i >= 0; i--)
    if (rows[i]) align(rows[i], "Descendientes");
  const nodes: NodePos[] = [],
    byId = new Map<string, NodePos>();

  // Una misma altura para todas las fichas visibles de la generación.
  const heights: number[] = [],
    tops: number[] = [];
  for (const g of order) {
    for (const id of g.members) {
      const lines = Math.max(0, nameLines(people.get(id)!).length - 2);
      heights[g.rank] = Math.max(heights[g.rank] || H, H + lines * 18);
    }
  }
  let top = 0;
  for (let rank = 0; rank < heights.length; rank++) {
    tops[rank] = top;
    top += (heights[rank] || H) + dy - H;
  }
  for (const g of order) {
    g.members.forEach((id) => {
      const n = {
        p: people.get(id)!,
        members: g.members,
        x: pos(id) * dx,
        y: tops[g.rank],
        height: heights[g.rank],
      };
      nodes.push(n);
      byId.set(id, n);
    });
  }
  const wires: Wire[] = [],
    families = new Map<string, NodePos[]>();
  const x = (n: NodePos) => n.x + W / 2;
  const adopted = new Set(
    t.links.filter((l) => l.kind === "Adoptiva").map((l) => l.a + ":" + l.b),
  );
  for (const n of nodes) {
    const parents = [...rel.get(n.p.id)!.Ascendientes].sort();
    if (!parents.length) continue;
    const key = parents.join(":");
    if (!families.has(key)) families.set(key, []);
    families.get(key)!.push(n);
  }
  const ports = new Map<string, string[]>();
  for (const key of families.keys())
    for (const id of key.split(":")) {
      if (!ports.has(id)) ports.set(id, []);
      ports.get(id)!.push(key);
    }
  for (const list of ports.values())
    list.sort(
      (a, b) =>
        average(families.get(a)!.map(x)) - average(families.get(b)!.map(x)),
    );
  const junctions = new Map<string, [number, number]>();
  const lanes = new Map<number, number[][]>();
  for (const [key, children] of families) {
    const ids = key.split(":"),
      parents = ids.map((id) => byId.get(id)!);
    const row = Math.max(...parents.map((n) => n.y));
    const xs = parents.map((n) => {
      const list = ports.get(n.p.id)!;
      return (
        x(n) +
        Math.min(40, 116 / list.length) *
          (list.indexOf(key) - (list.length - 1) / 2)
      );
    });
    const mid = parents.length === 2 ? average(parents.map(x)) : average(xs);
    const lo = Math.min(...xs, ...children.map(x)),
      hi = Math.max(...xs, ...children.map(x));
    if (!lanes.has(row)) lanes.set(row, []);
    const used = lanes.get(row)!;
    let lane = 0;
    while (used.some(([a, b, i]) => i === lane && b >= lo && a <= hi)) lane++;
    used.push([lo, hi, lane]);
    const bottom = row + parents.find((p) => p.y === row)!.height;
    const top = bottom + 18 + (12 * lane) / (lane + 2),
      lower = bottom + 38 + (18 * lane) / (lane + 1);
    junctions.set(key, [mid, top]);
    const line = parents
      .map((p, i) =>
        p.y === row
          ? "M" + xs[i] + " " + bottom + "V" + top + "H" + mid
          : "M" +
            xs[i] +
            " " +
            (p.y + p.height) +
            "V" +
            (p.y + p.height + 28) +
            "H" +
            (p.x + W + 25) +
            "V" +
            top +
            "H" +
            mid,
      )
      .join("");
    for (const child of children) {
      const isAdopted = ids.some((id) => adopted.has(id + ":" + child.p.id));
      // Entre familias ordenadas la interpolación mantiene ese orden incluso
      // cuando las horizontales largas de varias parejas se superpondrían.
      const adjacent = child.y === bottom + dy - H;
      const single = children.length === 1 && adjacent;
      const down = single
        ? "C" +
          mid +
          " " +
          (bottom + 38) +
          " " +
          x(child) +
          " " +
          (bottom + 38) +
          " " +
          x(child) +
          " " +
          (child.y - 18) +
          "V" +
          child.y
        : adjacent
          ? "H" + x(child) + "V" + child.y
          : "H" +
            (child.x - 25) +
            "V" +
            (child.y - 32) +
            "H" +
            x(child) +
            "V" +
            child.y;
      wires.push({
        ids: [...ids, child.p.id],
        path: line + "M" + mid + " " + top + (single ? "" : "V" + lower) + down,
        label:
          parents.map((p) => full(p.p)).join(" y ") + " → " + full(child.p),
        pair: false,
        adopted: isAdopted,
        dot: [mid, top],
      });
    }
  }
  for (const l of t.links)
    if (l.type === "pair") {
      const [a, b] = [byId.get(l.a)!, byId.get(l.b)!].sort((a, b) => a.x - b.x);
      const path =
        a.y === b.y &&
        groups.get(a.p.id) === groups.get(b.p.id) &&
        Math.abs(
          groups.get(a.p.id)!.members.indexOf(a.p.id) -
            groups.get(a.p.id)!.members.indexOf(b.p.id),
        ) === 1
          ? "M" + (a.x + W) + " " + (a.y + a.height / 2) + "H" + b.x
          : "M" +
            x(a) +
            " " +
            a.y +
            "v-18H" +
            (b.x - 24) +
            "V" +
            (b.y - 18) +
            "H" +
            x(b) +
            "v18";
      wires.push({
        path,
        ids: [l.a, l.b],
        label: l.kind + " · " + full(a.p) + " y " + full(b.p),
        pair: true,
        former: l.kind === "Divorcio" || l.kind === "Separación",
        adopted: false,
      });
    }
  return { nodes, byId, wires, rel, families, junctions };
}
export function bounds(nodes: NodePos[]) {
  const left = Math.min(...nodes.map((n) => n.x)),
    top = Math.min(...nodes.map((n) => n.y));
  return {
    left,
    top,
    width: Math.max(...nodes.map((n) => n.x)) + W - left,
    height: Math.max(...nodes.map((n) => n.y + n.height)) - top,
  };
}
