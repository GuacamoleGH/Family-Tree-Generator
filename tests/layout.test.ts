import { test, expect } from "vitest";
import {
  foldedLayout,
  bounds,
  lifeYears,
  layout,
  W,
  H,
  hiddenNodes,
  type Direction,
} from "../src/layout";
import { complex, portrait } from "./fixture";
test("1.000 personas, primos casados, adopción, varias parejas y diez generaciones", () => {
  const t = complex(1000);
  t.people[0].second = "Fernández de la Fuente ".repeat(5);
  const start = performance.now(),
    g = layout(t);
  console.log("Distribución de 1.000 fichas (ms)", performance.now() - start);
  expect(g.byId.get("yo")!.height).toBeGreaterThan(H);
  expect(g.nodes.length).toBe(1000);
  expect(g.wires.some((w) => w.adopted)).toBe(true);
  expect(
    g.wires.some(
      (w) =>
        w.ids.includes("papa") &&
        w.ids.includes("madrastra") &&
        w.ids.includes("media"),
    ),
  ).toBe(true);
  for (const l of t.links)
    if (l.type === "parent")
      expect(g.byId.get(l.a)!.y).toBeLessThan(g.byId.get(l.b)!.y);
  for (const d of [
    "Ascendientes",
    "Descendientes",
    "Parejas",
    "Hermanos",
    null,
  ] as (Direction | null)[]) {
    const hidden = hiddenNodes(
      g.rel,
      d ? [[d === "Parejas" ? "papa" : "yo", d]] : [],
    );
    if (d) expect(hidden.size).toBeGreaterThan(0);
    const nodes = g.nodes.filter((n) => !hidden.has(n.p.id));
    for (let i = 0; i < nodes.length; i++)
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i],
          b = nodes[j];
        if (
          Math.abs(a.x - b.x) < W &&
          a.y < b.y + b.height &&
          b.y < a.y + a.height
        )
          throw Error("Tarjetas solapadas");
      }
  }
});
test("Solo las parejas separadas o divorciadas tienen línea discontinua", () => {
  const t = complex();
  const couple = t.links.find((l) => l.type === "pair")!;
  for (const kind of [
    "Matrimonio",
    "Pareja de hecho",
    "Separación",
    "Divorcio",
    "Viudedad",
  ]) {
    couple.kind = kind;
    const wire = layout(t).wires.find(
      (w) => w.pair && w.ids.includes(couple.a) && w.ids.includes(couple.b),
    );
    expect(wire?.former).toBe(["Divorcio", "Separación"].includes(kind));
  }
});

test("Seis generaciones ordenadas por la posición de cada hijo", () => {
  const t: import("../src/model").Tree = { people: [], links: [], me: "1" };
  for (let i = 1; i <= 63; i++) {
    t.people.push({
      id: String(i),
      name: "Persona " + i,
      sex: i % 2 ? "F" : "M",
      status: "unknown",
    });
    if (i > 1)
      t.links.push({
        a: String(i),
        b: String(i >> 1),
        type: "parent",
        kind: "Biológica",
      });
    if (i > 1 && i % 2)
      t.links.push({
        a: String(i),
        b: String(i - 1),
        type: "pair",
        kind: "Matrimonio",
      });
  }
  for (let pass = 0; pass < 15; pass++) {
    t.links.unshift(t.links.pop()!);
    t.people.reverse();
    const g = layout(t);
    const x = (i: number) => g.byId.get(String(i))!.x;
    for (let i = 1; i <= 31; i++) {
      expect(x(i * 2)).toBeLessThan(x(i * 2 + 1));
      expect(x(i * 2 + 1) - x(i * 2) - W).toBeCloseTo(10);
      if (i === 1) expect((x(2) + x(3)) / 2).toBeCloseTo(x(1), 2);
      const junction = g.junctions.get(
        [String(i * 2), String(i * 2 + 1)].sort().join(":"),
      )!;
      expect(junction[0]).toBeCloseTo((x(i * 2) + x(i * 2 + 1) + W) / 2);
      if (!Number.isInteger(Math.log2(i + 1)))
        expect(x(i * 2 + 1)).toBeLessThan(x(i * 2 + 2));
    }
  }
});

test("Los tíos y sus parejas quedan del lado del padre o la madre al plegar ramas", () => {
  const t = portrait();
  // El orden alfabético de los bisabuelos no debe invertir las ramas.
  t.people.find((p) => p.id === "8")!.name = "Andrés";
  const g = layout(t);
  for (const hidden of [
    new Set<string>(),
    hiddenNodes(g.rel, [["2", "Hermanos"]]),
    hiddenNodes(g.rel, [["3", "Hermanos"]]),
    hiddenNodes(g.rel, [["2", "Descendientes"]]),
  ]) {
    const { byId } = foldedLayout(t, hidden);
    const x = (id: string) => byId.get(id)!.x;
    expect(x("2")).toBeLessThan(x("3"));
    expect(x("5")).toBeLessThan(x("6"));
    for (const id of ["16", "17"])
      if (!hidden.has(id)) expect(x(id)).toBeLessThan(x("2"));
    for (const id of ["19", "20", "22", "23"])
      if (!hidden.has(id)) expect(x(id)).toBeGreaterThan(x("3"));
  }
});

test("Plegar la rama materna oculta tíos, parejas y primos y recupera su espacio", () => {
  const t = complex();
  t.links = t.links.filter((l) => l.a !== "prima");
  t.people.push({ ...t.people[0], id: "tia" });
  t.links.push({ type: "pair", kind: "Matrimonio", a: "tio", b: "tia" });
  const g = layout(t),
    hidden = hiddenNodes(g.rel, [["mama", "Ascendientes"]]);
  for (const id of ["abuela", "gen9", "tio", "tia", "prima"])
    expect(hidden.has(id)).toBe(true);
  for (const id of ["mama", "papa", "yo", "hermano"])
    expect(hidden.has(id)).toBe(false);
  const next = foldedLayout(t, hidden);
  expect(bounds(next.nodes).height).toBeLessThan(bounds(g.nodes).height);
  expect(next.wires.every((w) => w.ids.every((id) => next.byId.has(id)))).toBe(
    true,
  );
});

test("Las ramas con matrimonios entre primos también se pliegan", () => {
  const t = complex(),
    g = layout(t);
  const hidden = hiddenNodes(g.rel, [["mama", "Ascendientes"]]);
  for (const id of ["tio", "prima", "sobrino"])
    expect(hidden.has(id)).toBe(true);
  for (const id of ["mama", "hermano", "yo"])
    expect(hidden.has(id)).toBe(false);
});
test("Años y estado sin símbolos ambiguos", () => {
  const p = { ...complex().people[0], status: "dead" as const };
  expect(lifeYears({ ...p, sex: "M" })).toBe("Fallecido");
  expect(lifeYears({ ...p, birth: "1914" })).toBe("1914–Fallecida");
  expect(lifeYears({ ...p, birth: "1940", death: "2025" })).toBe("1940–2025");
});
