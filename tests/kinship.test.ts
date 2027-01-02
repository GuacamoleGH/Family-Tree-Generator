import { expect, test } from "vitest";
import { kinship } from "../src/kinship";
import { fresh } from "../src/model";
import { complex } from "./fixture";
test("Antepasado común más cercano, adopción, medio hermano y familia política", () => {
  const t = complex(18);
  const labels = kinship(t);
  expect(labels.get("papa")).toBe("Padre");
  expect(labels.get("abuela")).toBe("Abuela");
  expect(labels.get("madrastra")).toBe("Madrastra");
  expect(labels.get("hermano")).toBe("Hermano");
  expect(labels.get("media")).toBe("Media hermana");
  expect(labels.get("tio")).toBe("Tío");
  expect(labels.get("prima")).toBe("Cuñada");
  expect(labels.get("sobrino")).toBe("Sobrino");
  t.links = t.links.filter((l) => l.a !== "prima" || l.type !== "pair");
  expect(kinship(t).get("prima")).toBe("Prima hermana");
  t.me = "mama";
  expect(kinship(t).get("papa")).toBe("Expareja");
  t.links.push({ a: "prima", b: "hermano", type: "pair", kind: "Matrimonio" });
  t.me = "hermano";
  expect(kinship(t).get("tio")).toBe("Suegro");
});
test("Líneas colaterales y términos por sexo", () => {
  const t = complex(17);
  for (const id of ["tia", "primo", "prima2", "nieta", "nuera", "otra"])
    t.people.push({ ...fresh(), id, name: id, sex: "F" });
  for (const [a, b] of [
    ["gen3", "tia"],
    ["tia", "primo"],
    ["primo", "prima2"],
    ["sobrino", "nieta"],
  ])
    t.links.push({ a, b, type: "parent", kind: "Biológica" });
  t.links.push(
    { a: "yo", b: "otra", type: "parent", kind: "Adoptiva" },
    { a: "otra", b: "nuera", type: "pair", kind: "Matrimonio" },
  );
  const k = kinship(t);
  expect(k.get("tia")).toBe("Tía abuela");
  expect(k.get("prima2")).toBe("Prima segunda");
  expect(k.get("nieta")).toBe("Sobrina nieta");
  expect(k.get("nuera")).toBe("Nuera");
  expect(k.get("gen3")).toBe("Ascendiente de 3.er grado");
});

test("Tíos abuelos políticos, segundos y parejas de primos sin ruta", () => {
  const t = complex(18);
  t.links = t.links.filter((l) => l.a !== "prima" || l.type !== "pair");
  for (const id of [
    "tía abuela",
    "pareja",
    "segundo",
    "prima segunda",
    "hijo",
    "cónyuge",
    "política",
    "remoto",
    "distante",
    "lejana",
    "esposa",
  ]) {
    t.people.push({
      ...fresh(),
      id,
      name: id,
      sex: id === "política" ? "F" : "M",
    });
  }
  for (const [a, b] of [
    ["gen3", "tía abuela"],
    ["tía abuela", "segundo"],
    ["segundo", "prima segunda"],
    ["prima", "hijo"],
    ["hijo", "remoto"],
    ["gen4", "distante"],
    ["distante", "lejana"],
  ])
    t.links.push({ a, b, type: "parent", kind: "Biológica" });
  for (const [a, b] of [
    ["tía abuela", "pareja"],
    ["prima", "cónyuge"],
    ["tio", "política"],
    ["lejana", "esposa"],
  ])
    t.links.push({ a, b, type: "pair", kind: "Matrimonio" });
  const labels = kinship(t);
  expect(labels.get("pareja")).toBe("Tío abuelo político");
  expect(labels.get("política")).toBe("Tía política");
  expect(labels.get("segundo")).toBe("Tío segundo");
  expect(labels.get("hijo")).toBe("Sobrino segundo");
  expect(labels.get("remoto")).toBe("Primo");
  expect(labels.has("cónyuge")).toBe(false);
  expect(labels.has("esposa")).toBe(false);
  expect(
    [...labels.values()].some((x) => x.includes(" de p") || x.includes("(")),
  ).toBe(false);
  expect(kinship({ ...t, me: "" }).size).toBe(0);
});
