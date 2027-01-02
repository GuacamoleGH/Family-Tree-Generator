import { test, expect } from "vitest";
import {
  foldedLayout,
  bounds,
  lifeYears,
  layout,
  W,
  H,
  hiddenNodes,
  parentsOnly,
  liveFolds,
  reveal,
  siblingsBeside,
  directLine,
  type Direction,
} from "../src/layout";
import { complex, portrait, secondUncles } from "./fixture";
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

test("Las familias de los tíos abuelos no cruzan las ramas de los abuelos", () => {
  const t = portrait({ greatUncles: true });
  const g = layout(t);
  const x = (id: number) => g.byId.get(String(id))!.x;
  expect(x(11)).toBeLessThan(x(8));
  expect(x(15)).toBeLessThan(x(12));
  expect(Math.max(x(25), x(26))).toBeLessThan(Math.min(x(4), x(5)));
  expect(Math.min(x(32), x(33))).toBeGreaterThan(Math.max(x(6), x(7)));
  expect(Math.max(x(27), x(28), x(29))).toBeLessThan(Math.min(x(16), x(17)));
  expect(Math.min(x(34), x(35), x(36))).toBeGreaterThan(
    Math.max(x(19), x(20), x(22), x(23)),
  );
  expect(Math.max(x(30), x(31))).toBeLessThan(x(18));
  expect(Math.min(x(37), x(38))).toBeGreaterThan(Math.max(x(21), x(24)));
  const hidden = hiddenNodes(g.rel, [["5", "Hermanos"]]);
  const folded = foldedLayout(t, hidden, g.rel);
  expect(folded.byId.has("25")).toBe(false);
  expect(folded.byId.get("5")!.x).toBeLessThan(folded.byId.get("4")!.x);
});

test("Cada grupo de tíos segundos queda bajo sus padres y separado de los tíos directos", () => {
  const t = portrait({ greatUncles: true, bothGrandparents: true });
  for (const pass of [0, 1]) {
    if (pass) {
      t.links.reverse();
      t.people.reverse();
    }
    const g = layout(t);
    const x = (id: number) => g.byId.get(String(id))!.x;
    const families = [25, 39, 46].sort((a, b) => x(a) - x(b));
    let end = -Infinity;
    for (const id of families) {
      const kids = [x(id + 2), x(id + 3), x(id + 4)];
      const mid = (x(id) + x(id + 1)) / 2;
      expect(Math.min(mid, ...kids) - end).toBeGreaterThan(W + 80);
      end = Math.max(mid, ...kids);
    }
    expect(Math.min(x(16), x(17), x(2)) - end).toBeGreaterThan(W + 80);
    expect(x(2)).toBeLessThan(x(3));
  }
});

test("Los hijos de una tía abuela no se mezclan con los hermanos del padre", () => {
  for (const options of [
    {},
    { mother: false },
    { maternal: false },
    { me: "Padre" },
    { me: "Maite" },
  ]) {
    const t = secondUncles(options);
    for (const pass of [0, 1]) {
      if (pass) {
        t.links.reverse();
        t.people.reverse();
      }
      const g = layout(t);
      const span = (...ids: string[]) => {
        const xs = ids.map((id) => g.byId.get(id)!.x + W / 2);
        return [Math.min(...xs), Math.max(...xs)];
      };
      const apart = (a: number[], b: number[]) =>
        expect(a[1] < b[0] || b[1] < a[0]).toBe(true);
      // Cada tramo incluye a los padres: así tampoco se cruzan sus líneas.
      apart(
        span("Salvador", "Isabel", "Marisa", "Salva", "Ana"),
        span("Francisco", "Micaela", "Maite", "Óscar", "Anabel", "Padre"),
      );
      const row = g.byId.get("Padre")!.y;
      for (const id of ["Marisa", "Salva", "Maite", "Anabel"])
        expect(g.byId.get(id)!.y).toBe(row);
      // Un tío sin hijos sigue en la generación de su hermana.
      if (g.byId.has("Tío")) expect(g.byId.get("Tío")!.y).toBe(row);
    }
  }
});

test("Cada hermano puede plegar a los demás sin ocultar la línea directa", () => {
  const t = secondUncles(),
    g = layout(t),
    line = directLine(g.rel, t.me);
  const beside = (id: string) =>
    [true, false].map((left) => siblingsBeside(g, line, id, left));
  expect(beside("Salva").flat()).toEqual(["Marisa"]);
  expect(beside("Marisa").flat()).toEqual(["Salva"]);
  expect(beside("Isabel").flat()).toEqual([]);
  for (const [id, r] of g.rel)
    for (const ids of beside(id)) {
      if (!ids.length) continue;
      const hidden = hiddenNodes(g.rel, [[id, "Hermanos", ids]]);
      for (const k of line) expect(hidden.has(k)).toBe(false);
      // Los hermanos que quedan conservan su lado al recolocar el árbol.
      const next = foldedLayout(t, hidden, g.rel);
      for (const k of r.Hermanos)
        if (next.byId.has(k))
          expect(next.byId.get(k)!.x < next.byId.get(id)!.x).toBe(
            g.byId.get(k)!.x < g.byId.get(id)!.x,
          );
      expect(ids.every((k) => hidden.has(k))).toBe(true);
    }
});

test("Comprimir deja solo a «Yo» y a sus padres", () => {
  for (const t of [
    complex(),
    portrait({ greatUncles: true }),
    secondUncles(),
    secondUncles({ mother: false }),
    secondUncles({ me: "Padre" }),
    secondUncles({ me: "Francisco" }),
    secondUncles({ me: "Bisabuelo F" }),
  ]) {
    t.people.push({ ...t.people[0], id: "suelta" });
    const g = layout(t),
      hidden = hiddenNodes(g.rel, parentsOnly(g, t.me));
    expect(
      t.people
        .map((p) => p.id)
        .filter((id) => !hidden.has(id))
        .sort(),
    ).toEqual([t.me, ...g.rel.get(t.me)!.Ascendientes].sort());
  }
  const g = layout(secondUncles());
  expect(parentsOnly(g, "")).toEqual([]);
});

test("Desde el árbol comprimido cada flecha abre un solo paso", () => {
  for (const t of [
    portrait({ greatUncles: true, bothGrandparents: true }),
    secondUncles(),
    secondUncles({ me: "Padre" }),
    secondUncles({ me: "Francisco" }),
  ]) {
    const g = layout(t);
    let folds = parentsOnly(g, t.me),
      hidden = hiddenNodes(g.rel, folds);
    for (let steps = 0; hidden.size; steps++) {
      expect(steps).toBeLessThan(t.people.length);
      // Solo se pulsan flechas visibles: las de hermanos exigen ver a los padres.
      const active = folds.filter(
        ([id, dir, ids]) =>
          !hidden.has(id) &&
          ids!.every((k) => hidden.has(k)) &&
          (dir !== "Hermanos" ||
            [...g.rel.get(id)!.Ascendientes].some((k) => !hidden.has(k))),
      );
      expect(active.length).toBeGreaterThan(0);
      for (const f of active) {
        const next = hiddenNodes(
          g.rel,
          folds.filter((x) => x !== f),
        );
        const shown = [...hidden].filter((k) => !next.has(k));
        expect(shown.length).toBeGreaterThan(0);
        for (const k of shown)
          expect(
            f[2]!.includes(k) ||
              f[2]!.some((target) => g.rel.get(target)!.Parejas.has(k)),
          ).toBe(true);
      }
      folds = folds.filter((x) => x !== active[0]);
      hidden = hiddenNodes(g.rel, folds);
    }
  }
  const t = secondUncles(),
    g = layout(t);
  const open = parentsOnly(g, t.me).filter(
    ([id, dir]) => id !== "Madre" || dir !== "Ascendientes",
  );
  const hidden = hiddenNodes(g.rel, open);
  expect([...g.rel.keys()].filter((k) => !hidden.has(k)).sort()).toEqual([
    "Abuela materna",
    "Abuelo materno",
    "Madre",
    "Padre",
    "Yo",
  ]);
});

test("Añadir una persona conserva lo comprimido y la deja a la vista", () => {
  const before = secondUncles();
  const folds = parentsOnly(layout(before), before.me);
  const visible = (parents: string[], id = "Nueva") => {
    const t = structuredClone(before);
    t.people.push({ ...t.people[0], id, name: id });
    for (const a of parents)
      t.links.push({ type: "parent", kind: "Biológica", a, b: id });
    const g = layout(t);
    const open = reveal(g.rel, liveFolds(g.rel, folds), id);
    const hidden = hiddenNodes(g.rel, open);
    return t.people.map((p) => p.id).filter((k) => !hidden.has(k));
  };
  for (const parents of [["Yo"], ["Padre", "Madre"]])
    expect(visible(parents).sort()).toEqual(["Madre", "Nueva", "Padre", "Yo"]);
  // Una tía materna exige abrir la rama materna, pero no la paterna.
  const aunt = visible(["Abuelo materno", "Abuela materna"]);
  expect(aunt).toContain("Nueva");
  expect(aunt).not.toContain("Tío");
  expect(aunt).not.toContain("Francisco");
  // Si desaparece la relación plegada, el pliegue no puede quedarse atascado.
  const t = structuredClone(before);
  t.links = t.links.filter((l) => l.b !== "Madre");
  const rel = layout(t).rel;
  expect(liveFolds(rel, folds).some(([id]) => id === "Madre")).toBe(false);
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
