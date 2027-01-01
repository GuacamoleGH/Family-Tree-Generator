import { type Tree, type Person, full } from "./model";
export const W = 280,
  H = 158,
  dx = W + 60,
  dy = H + 122;
export type NodePos = { p: Person; x: number; y: number; height: number };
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
  kids: Group[];
  up: Set<Group>;
  rank: number;
  size: number;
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
export function hiddenNodes(
  rel: ReturnType<typeof neighbors>,
  folds: [string, Direction][],
) {
  const hidden = new Set<string>();
  for (const [id, dir] of folds) {
    const origin = rel.get(id);
    if (!origin) continue;
    const list = [...origin[dir]],
      seen = new Set([id, ...list]);
    const follow: Direction[] =
      dir === "Ascendientes"
        ? ["Ascendientes"]
        : dir === "Parejas"
          ? ["Ascendientes"]
          : ["Descendientes", "Parejas"];
    for (let i = 0; i < list.length; i++) {
      const current = list[i];
      hidden.add(current);
      for (const d of follow)
        for (const k of rel.get(current)![d])
          if (
            !seen.has(k) &&
            !origin.Ascendientes.has(k) &&
            !origin.Parejas.has(k) &&
            !origin.Hermanos.has(k)
          ) {
            list.push(k);
            seen.add(k);
          }
    }
  }
  return hidden;
}
export function layout(t: Tree) {
  const rel = neighbors(t);
  const groups = new Map<string, Group>();
  for (const p of t.people)
    groups.set(p.id, {
      members: [p.id],
      kids: [],
      up: new Set(),
      rank: 0,
      size: 0,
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
    const parents = [...r.Ascendientes];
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
        g.kids.push(kid);
      }
    }
  }
  // Cada subárbol recibe una franja exclusiva. Las uniones entre ramas
  // comparten una única ficha y se trazan después de fijar las posiciones.
  for (let i = order.length - 1; i >= 0; i--) {
    const g = order[i];
    g.size = Math.max(
      g.members.length,
      g.kids.reduce((n, k) => n + k.size, 0),
    );
  }
  let start = 0;
  for (const g of roots) {
    g.left = start;
    start += g.size;
  }
  const nodes: NodePos[] = [],
    byId = new Map<string, NodePos>();
  const people = new Map(t.people.map((p) => [p.id, p]));
  // Reserva la altura de cada generación antes de plegar ramas.
  const heights: number[] = [],
    tops: number[] = [];
  for (const g of order) {
    for (const id of g.members) {
      const length = full(people.get(id)!).length;
      const lines = Math.max(0, Math.ceil((length - 60) / 12));
      heights[g.rank] = Math.max(heights[g.rank] || H, H + lines * 18);
    }
  }
  let top = 0;
  for (let rank = 0; rank < heights.length; rank++) {
    tops[rank] = top;
    top += (heights[rank] || H) + dy - H;
  }
  for (const g of order) {
    const center = g.left + g.size / 2;
    g.members.forEach((id, i) => {
      const n = {
        p: people.get(id)!,
        x: (center + i - g.members.length / 2) * dx,
        y: tops[g.rank],
        height: heights[g.rank],
      };
      nodes.push(n);
      byId.set(id, n);
    });
    const index = (k: Group) => {
      const parents = k.members
        .flatMap((id) => [...rel.get(id)!.Ascendientes])
        .map((p) => g.members.indexOf(p))
        .filter((i) => i >= 0);
      return parents.reduce((s, n) => s + n, 0) / parents.length;
    };
    g.kids.sort((a, b) => index(a) - index(b));
    let pos = center - g.kids.reduce((n, k) => n + k.size, 0) / 2;
    for (const child of g.kids) {
      child.left = pos;
      pos += child.size;
    }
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
  const lanes = new Map<number, number[][]>();
  for (const [key, children] of families) {
    const ids = key.split(":"),
      parents = ids.map((id) => byId.get(id)!);
    const row = Math.max(...parents.map((n) => n.y));
    const xs = parents.map((n) => {
      const list = ports.get(n.p.id)!;
      return (
        x(n) +
        Math.min(32, 150 / list.length) *
          (list.indexOf(key) - (list.length - 1) / 2)
      );
    });
    const mid = xs.reduce((a, b) => a + b) / xs.length;
    const lo = Math.min(...xs, ...children.map(x)),
      hi = Math.max(...xs, ...children.map(x));
    if (!lanes.has(row)) lanes.set(row, []);
    const used = lanes.get(row)!;
    let lane = 0;
    while (used.some(([a, b, i]) => i === lane && b >= lo && a <= hi)) lane++;
    used.push([lo, hi, lane]);
    const bottom = row + parents.find((p) => p.y === row)!.height;
    const top = bottom + 29 + (lane % 6) * 6,
      lower = bottom + 74 + (lane % 6) * 5;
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
      const down =
        child.y === bottom + dy - H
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
        path: line + "M" + mid + " " + top + "V" + lower + down,
        label:
          parents.map((p) => full(p.p)).join(" y ") + " → " + full(child.p),
        pair: false,
        adopted: isAdopted,
        dot: parents.length > 1 ? [mid, top] : undefined,
      });
    }
  }
  for (const l of t.links)
    if (l.type === "pair") {
      const [a, b] = [byId.get(l.a)!, byId.get(l.b)!].sort((a, b) => a.x - b.x);
      const path =
        a.y === b.y && b.x - a.x === dx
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
  return { nodes, byId, wires, rel };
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
