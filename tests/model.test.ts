import { test, expect } from "vitest";
import {
  fresh,
  age,
  displayDate,
  eligibleChildren,
  family,
  missingParents,
  suggest,
  parseDate,
  addRelative,
  reversed,
  empty,
  warnings,
} from "../src/model";
const dad = {
  ...fresh(),
  name: "Luis",
  first: "Soto",
  sex: "M" as const,
  birth: "1975",
};
const mom = {
  ...fresh(),
  name: "Sara",
  first: "de la Fuente",
  sex: "F" as const,
};
const child = {
  ...fresh(),
  name: "Elena",
  first: "de la Fuente",
  second: "Soto",
  birth: "antes de 1970",
};
const t = addRelative(
  { ...empty(), people: [dad, mom] },
  child,
  "Hijo",
  dad,
  "Adoptiva",
  [dad, mom],
);
test("Orden de apellidos, inversión y filiación adoptiva", () => {
  expect(suggest("Hijo", mom, [mom, dad])).toEqual(["Soto", "de la Fuente"]);
  expect(reversed(t, [dad, mom])).toBe(true);
  expect(suggest("Padre", child, [mom], true)).toEqual(["Soto", ""]);
  expect(suggest("Madre", child, [dad], true)).toEqual(["de la Fuente", ""]);
  expect(suggest("Hermano", child, [dad, mom])).toEqual([
    "de la Fuente",
    "Soto",
  ]);
  expect(suggest("Hermano", child, [dad], false, false)).toEqual(["Soto", ""]);
  expect(suggest("Hijo", mom, [mom])).toEqual(["", "de la Fuente"]);
  expect(warnings(t)).toHaveLength(1);
});
test("Fechas parciales y aproximadas", () => {
  expect(parseDate("hacia 1890")?.month).toBe(0);
  expect(parseDate("después de 03/2000")?.day).toBe(0);
  expect(parseDate("29/02/1900")).toBeNull();
  expect(parseDate("29/02/2000")?.day).toBe(29);
});
test("Hermanos con progenitor sin identificar", () => {
  const data = addRelative(
    { ...empty(), people: [dad] },
    child,
    "Hermano",
    dad,
    "Biológica",
    [],
  );
  expect(data.links[0].a).toBe(data.links[1].a);
  expect(data.people[2].placeholder).toBe(true);
});

test("Una pareja comparte solo los hijos sin segundo progenitor y respeta las exclusiones", () => {
  const base = addRelative(
    { ...empty(), people: [dad] },
    child,
    "Hijo",
    dad,
    "Biológica",
    [dad],
  );
  const step = addRelative(base, mom, "Pareja", dad, "Matrimonio", [], {
    children: [],
  });
  expect(family(step, child.id).parents).toEqual([dad]);
  const couple = addRelative(base, mom, "Pareja", dad, "Matrimonio", []);
  expect(family(couple, child.id).parents).toEqual([dad, mom]);
  expect(eligibleChildren(couple, dad, fresh())).toEqual([]);
  expect(missingParents(family(couple, child.id).biological)).toEqual([]);
  expect(() =>
    addRelative(couple, fresh(), "Madre", child, "Biológica", []),
  ).toThrow();
  for (const join of [true, false]) {
    const data = addRelative(base, mom, "Madre", child, "Biológica", [dad], {
      couple: join,
    });
    expect(family(data, mom.id).partners.length).toBe(Number(join));
    expect(data.people.length).toBe(3);
  }
});
test("Edad cumplida, al fallecer y con años aproximados", () => {
  expect(age({ ...dad, birth: "10/11/2006" }, new Date(2026, 10, 9))).toBe(
    "19 años",
  );
  expect(
    age({ ...dad, birth: "10/11/2006", status: "dead", death: "10/11/2026" }),
  ).toBe("20 años");
  expect(
    age({ ...dad, birth: "hacia 1950", status: "dead", death: "2020" }),
  ).toBe("≈ 70 años");
  expect(displayDate("10/11/2006", true)).toBe("10 de noviembre de 2006");
});
