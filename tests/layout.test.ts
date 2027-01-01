import { test, expect } from "vitest";
import { layout, W, H, hiddenNodes, type Direction } from "../src/layout";
import { complex } from "./fixture";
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
