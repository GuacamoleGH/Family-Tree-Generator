import { test, expect, type Page } from "@playwright/test";
import { type Tree, empty, fresh } from "../src/model";
import { complex, portrait } from "./fixture";
function demo() {
  const t = empty();
  const names = [
    "Elena Torres",
    "Antonio Ruiz",
    "Claudia Ruiz",
    "Javier López",
    "Mateo Ruiz",
    "Laura Gil",
    "Inés López",
    "Daniel López",
    "Sofía Ruiz",
  ];
  names.forEach((s, i) => {
    const [name, first] = s.split(" ");
    t.people.push({
      ...fresh(),
      name,
      first,
      id: "n" + i,
      birth: String([1944, 1941, 1970, 1968, 1973, 1975, 1997, 2000, 2002][i]),
      sex: [0, 2, 5, 6, 8].includes(i) ? "F" : "M",
    });
  });
  t.me = "n6";
  for (const [a, b, ...children] of [
    [0, 1, 2, 4],
    [2, 3, 6, 7],
    [4, 5, 8],
  ]) {
    t.links.push({ type: "pair", a: "n" + a, b: "n" + b, kind: "Matrimonio" });
    for (const child of children)
      for (const parent of [a, b])
        t.links.push({
          type: "parent",
          a: "n" + parent,
          b: "n" + child,
          kind: "Biológica",
        });
  }
  return t;
}
export async function seed(page: Page, t: Tree) {
  const email = crypto.randomUUID() + "@example.com",
    password = crypto.randomUUID();
  const api = "/api/collections/users/";
  await page.request.post(api + "records", {
    data: {
      email,
      username: "test" + crypto.randomUUID().slice(0, 12),
      password,
      passwordConfirm: password,
    },
  });
  await page.goto("/");
  await page.getByLabel("Correo o nombre de usuario").fill(email);
  await page.locator('input[autocomplete="current-password"]').fill(password);
  const auth = page.waitForResponse((r) =>
    r.url().endsWith(api + "auth-with-password"),
  );
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  const response = await auth;
  await expect(page.getByText("Crear mi ficha")).toBeVisible();
  const { token } = await response.json();
  const saved = await page.request.put("/api/raices/tree", {
    data: { tree: t, revision: 0 },
    headers: { Authorization: token },
  });
  expect(saved.ok()).toBe(true);
  await page.reload();
  await expect(page.locator(".card").first()).toBeVisible();
}
test("Ramas, zoom y búsqueda", async ({ page }) => {
  const family = demo();
  family.people[5].name = "María Laura";
  family.people[5].first = "de la Fuente";
  family.people[5].second = "Fernández de Córdoba";
  await seed(page, family);
  const name = page.locator(".card strong").filter({ hasText: "María Laura" });
  expect(await name.evaluate((e) => e.scrollHeight <= e.clientHeight + 1)).toBe(
    true,
  );
  await name.click();
  await expect(page.locator(".chosen strong")).toContainText("María Laura");
  await expect(page.locator(".mine strong")).toHaveText("Inés López");
  await page.getByLabel("Cerrar panel").click();
  await expect(page.locator(".chosen")).toHaveCount(0);
  await page.getByLabel("Ajustar a pantalla").click();
  await expect(page.locator(".card")).toHaveCount(9);
  await page.waitForTimeout(380);
  await page.screenshot({ path: ".tmp/tree.png", animations: "disabled" });
  await expect(page.locator(".children")).toHaveCount(3);
  const mother = page.getByRole("button", {
    name: "Claudia Ruiz",
    exact: true,
  });
  await mother.hover();
  await page.getByLabel("Añadir familiar a Claudia Ruiz").click();
  await expect(page.locator(".addMenu button")).toHaveCount(3);
  await expect(page.locator(".addMenu")).not.toContainText(/madre|padre/);
  await page.keyboard.press("Escape");
  await page
    .getByLabel("Ocultar descendientes de Javier López y Claudia Ruiz")
    .click();
  await expect(page.locator(".card")).toHaveCount(7);
  await page
    .getByLabel("Mostrar descendientes de Javier López y Claudia Ruiz")
    .click();
  await page.locator(".viewport").click({ position: { x: 4, y: 4 } });
  await expect(page.locator(".chosen")).toHaveCount(0);
  const positions = () =>
    page
      .locator(".card")
      .evaluateAll((cards) =>
        Object.fromEntries(
          cards.map((c) => [c.textContent, c.getBoundingClientRect().toJSON()]),
        ),
      );
  const initial = await positions();
  await page.locator(".mine .card").hover();
  await page.getByLabel("Ocultar hermanos de Inés López").click();
  await expect(page.locator(".card")).toHaveCount(8);
  const mine = await page.locator(".mine .card").textContent();
  expect((await positions())[mine!].x).toBeCloseTo(initial[mine!].x, 2);
  await page.getByLabel("Ocultar ascendientes de Inés López").click();
  await expect(page.locator(".card")).toHaveCount(1);
  await expect(page.locator(".toggle")).toHaveCount(1);
  await page.getByLabel("Mostrar ascendientes de Inés López").click();
  await page.getByLabel("Mostrar hermanos de Inés López").click();
  expect((await positions())[mine!].x).toBeCloseTo(initial[mine!].x, 2);
  await mother.hover();
  const before = await mother.boundingBox();
  await page.getByLabel("Ocultar ascendientes de Claudia Ruiz").click();
  await expect(page.locator(".card")).toHaveCount(4);
  expect((await mother.boundingBox())!.x).toBeCloseTo(before!.x, 2);
  expect((await mother.boundingBox())!.y).toBeCloseTo(before!.y, 2);
  await page.getByLabel("Mostrar ascendientes de Claudia Ruiz").click();
  await expect(page.locator(".card")).toHaveCount(9);
  await page.getByLabel("Acercar").click();
  await page.getByPlaceholder("Buscar persona").fill("sofia");
  await page.getByLabel("Ajustar a pantalla").click();
  await page.waitForTimeout(300);
  await page.getByPlaceholder("Buscar persona").fill("sofia");
  await page.screenshot({ path: ".tmp/search.png", animations: "disabled" });
  await page.locator(".results button").first().click();
  await expect(page.locator(".chosen strong")).toHaveText("Sofía Ruiz");
  await page.getByLabel("Volver a mí").click();
  await expect(page.locator(".chosen strong")).toHaveText("Inés López");
  await page.getByLabel("Ajustar a pantalla").click();
  await page.getByLabel("Cambiar tema").click();
  await page.setViewportSize({ width: 360, height: 740 });
  await page.reload();
  await expect(page.locator(".mine")).toBeVisible();
  await page.screenshot({ path: ".tmp/mobile.png", animations: "disabled" });
  await page.locator(".mine .card").click();
  await page.waitForTimeout(330);
  await page.screenshot({ path: ".tmp/person.png", animations: "disabled" });
});

import { readFile } from "node:fs/promises";
import { unzipSync } from "fflate";
import { importGed } from "../src/gedcom";
test("Recorte, miniatura privada, cinco descargas, importar y deshacer", async ({
  page,
}) => {
  await seed(page, demo());
  await page.locator(".card").filter({ hasText: "Inés López" }).click();
  await page.getByText("Editar", { exact: true }).click();
  const picker = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Elegir foto" }).click();
  await (
    await picker
  ).setFiles({
    name: "foto.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await expect(page.locator("canvas")).toBeVisible();
  await page.waitForTimeout(100);
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.locator(".mine img")).toBeVisible();
  let file = Buffer.alloc(0) as Buffer;
  for (const name of [
    "Imagen PNG",
    "Documento PDF",
    "ZIP con fotos",
    "GEDCOM 5.5.1",
    "GEDCOM 7",
  ]) {
    await page.getByRole("button", { name: "Exportar" }).click();
    const download = page.waitForEvent("download", { timeout: 6000 });
    await page.getByText(name, { exact: true }).click();
    file = await readFile(await (await download).path());
    if (name.includes("ZIP"))
      expect(Object.keys(unzipSync(file)).some((k) => k.endsWith(".jpg"))).toBe(
        true,
      );
    if (name.includes("PDF"))
      expect(file.subarray(0, 4).toString()).toBe("%PDF");
    if (name.includes("PNG"))
      expect(file.subarray(1, 4).toString()).toBe("PNG");
    if (name.includes("GEDCOM"))
      expect(importGed(file.toString()).tree.people.length).toBe(9);
  }
  await page.getByRole("button", { name: "Importar", exact: true }).click();
  const gedPicker = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Elegir archivo GEDCOM" }).click();
  await (
    await gedPicker
  ).setFiles({ name: "arbol.ged", mimeType: "text/plain", buffer: file });
  await expect(page.getByText("Posibles duplicados (9)")).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Importar GEDCOM" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByPlaceholder("Buscar persona").fill("Inés");
  await expect(page.locator(".results button")).toHaveCount(2);
  await page.getByLabel("Deshacer").click();
  await expect(page.getByRole("status")).toHaveText("Cambios guardados");
  await page.getByPlaceholder("Buscar persona").fill("Inés");
  await expect(page.locator(".results button")).toHaveCount(1);
});
test("Navegación real con mil fichas", async ({ page }) => {
  await seed(page, complex(1000));
  await page.getByPlaceholder("Buscar persona").fill("p980");
  await page.locator(".results button").first().click();
  await expect(page.locator(".chosen strong")).toHaveText("p980");
  await page.getByLabel("Ajustar a pantalla").click();
  await expect(page.locator(".zoomBar small")).toHaveText("65%");
  await expect(page.locator(".card").first()).toBeVisible();
  await expect(page.locator(".zoomBar small")).not.toHaveText("0%");
});

test("Los tíos abuelos y sus hijos conservan su lado al plegar y desplegar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await seed(page, portrait({ greatUncles: true }));
  await page.getByLabel("Ajustar a pantalla").click();
  await page.waitForTimeout(330);
  const card = (id: number) =>
    page.getByRole("button", { name: "Persona " + id, exact: true });
  const x = async (id: number) => (await card(id).boundingBox())!.x;
  await page.screenshot({ path: ".tmp/great-uncles.png" });
  for (const [owner, sibling, child, uncle, side] of [
    [5, 25, 29, 16, "left"],
    [6, 32, 36, 22, "right"],
  ] as const) {
    const toggle = page.getByLabel("Ocultar hermanos de Persona " + owner, {
      exact: true,
    });
    await expect(toggle).toHaveClass(new RegExp(side));
    await toggle.click();
    await expect(card(sibling)).toHaveCount(0);
    await expect(card(child)).toHaveCount(0);
    await page
      .getByLabel("Mostrar hermanos de Persona " + owner, { exact: true })
      .click();
    await expect(card(child)).toBeVisible();
    expect((await x(sibling)) < (await x(owner))).toBe(side === "left");
    expect((await x(child)) < (await x(uncle))).toBe(side === "left");
  }
});

test("Los dos abuelos pueden plegar sus familias por separado en el mismo lado", async ({
  page,
}) => {
  await page.setViewportSize({ width: 2560, height: 1100 });
  await seed(page, portrait({ greatUncles: true, bothGrandparents: true }));
  await page.getByLabel("Ajustar a pantalla").click();
  await page.waitForTimeout(330);
  const toggle = (id: number) =>
    page.getByLabel("Ocultar hermanos de Persona " + id, { exact: true });
  const card = (id: number) =>
    page.getByRole("button", { name: "Persona " + id, exact: true });
  await page.screenshot({ path: ".tmp/extended-family.png" });
  await toggle(4).click();
  await expect(card(41)).toHaveCount(0);
  await expect(card(27)).toBeVisible();
  await toggle(5).click();
  await expect(card(27)).toHaveCount(0);
  await expect(card(48)).toHaveCount(0);
  await expect(card(16)).toBeVisible();
});

test("Ocho bisabuelos, nombres largos y ramas maternas plegadas en ambos temas", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await seed(page, portrait());
  await page.getByLabel("Ajustar a pantalla").click();
  await page.waitForTimeout(330);
  await expect(page.locator(".card")).toHaveCount(24);
  await expect(
    page.locator(".card").filter({ hasText: "1914–Fallecida" }),
  ).toHaveCount(1);
  await page.screenshot({ path: ".tmp/portrait.png" });
  const fold = page.getByLabel("Ocultar ascendientes de Persona 3", {
    exact: true,
  });
  await fold.click();
  await expect(page.locator(".card")).toHaveCount(12);
  await page
    .getByLabel("Mostrar ascendientes de Persona 3", { exact: true })
    .click();
  for (const width of [1920, 1440, 768, 390, 360]) {
    await page.setViewportSize({ width, height: width > 900 ? 1080 : 800 });
    await page.getByLabel("Volver a mí").click();
    await page.waitForTimeout(300);
    for (const mode of ["dark", "light"]) {
      if ((await page.locator("html").getAttribute("data-theme")) !== mode)
        await page.getByLabel("Cambiar tema").click();
      await expect(page.locator(".mine .card")).toBeInViewport({ ratio: 0.99 });
      expect(
        await page
          .locator(".card")
          .evaluateAll((cards) =>
            cards.every(
              (c) =>
                c.scrollHeight <= c.clientHeight + 1 &&
                c.scrollWidth <= c.clientWidth + 1,
            ),
          ),
      ).toBe(true);
      await page.screenshot({
        path: ".tmp/portrait-" + width + "-" + mode + ".png",
      });
    }
  }
});
