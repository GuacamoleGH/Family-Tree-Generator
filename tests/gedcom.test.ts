import { test, expect } from "vitest";
import { complex } from "./fixture";
import { importGed, exportGed, splitSurname } from "../src/gedcom";
for (const v of ["5.5.1", "7.0"] as const)
  test("Ida y vuelta GEDCOM " + v, () => {
    const t = complex(23);
    const p = t.people[0];
    Object.assign(p, {
      name: "Érica",
      first: "de la Fuente",
      second: "Del Río",
      notes: "@Texto\nLínea dos " + "ñ".repeat(300),
      birth: "hacia 3/1890",
      birthPlace: "Málaga",
      status: "dead",
      death: "después de 8/7/1971",
    });
    const doc = exportGed(t, v),
      report = importGed(doc, t.people);
    expect(report.tree.people).toHaveLength(t.people.length);
    expect(report.tree.people[0]).toMatchObject({
      name: p.name,
      first: p.first,
      second: p.second,
      birth: p.birth,
      notes: p.notes,
      death: p.death,
      birthPlace: p.birthPlace,
    });
    expect(report.tree.links.map((l) => l.kind).sort()).toEqual(
      t.links.map((l) => l.kind).sort(),
    );
    expect(report.duplicates.length).toBe(t.people.length);
  });
test("Apellidos compuestos, datos externos y fecha no compatible", () => {
  expect(splitSurname("de la Fuente del Río")).toEqual({
    first: "de la Fuente",
    second: "del Río",
    uncertain: true,
  });
  const r = importGed(
    "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @P1@ INDI\n1 NAME Luis /de la Fuente Gil/\n1 BIRT\n2 DATE BET 1890 AND 1892\n1 OBJE @P2@\n0 TRLR",
  );
  expect(r.review.size).toBe(1);
  expect(r.warnings.length).toBeGreaterThan(1);
  expect(r.tree.people[0].birth).toBe("");
  expect(() => importGed("0 HEAD")).toThrow();
});
