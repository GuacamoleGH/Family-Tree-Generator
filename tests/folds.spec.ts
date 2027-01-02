import { test, expect } from "@playwright/test";
import { secondUncles } from "./fixture";
import { demo, seed } from "./seed";
test("Los hermanos se pliegan en ambos sentidos y el árbol se comprime a los padres", async ({
  page,
}) => {
  await page.setViewportSize({ width: 2300, height: 1150 });
  const t = secondUncles();
  // El servidor solo admite identificadores sin espacios ni tildes.
  const ids = new Map(t.people.map((p, i) => [p.id, "n" + i]));
  t.me = ids.get(t.me)!;
  for (const p of t.people) p.id = ids.get(p.id)!;
  for (const l of t.links) {
    l.a = ids.get(l.a)!;
    l.b = ids.get(l.b)!;
  }
  await seed(page, t);
  await page.getByLabel("Ajustar a pantalla").click();
  await page.waitForTimeout(330);
  await page.screenshot({ path: ".tmp/siblings.png" });
  const card = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const arrow = (name: string) => page.getByLabel(name, { exact: true });
  for (const [owner, other] of [
    ["Salva", "Marisa"],
    ["Marisa", "Salva"],
  ]) {
    await arrow("Ocultar hermanos de " + owner).click();
    await expect(card(other)).toHaveCount(0);
    await expect(card(owner)).toBeVisible();
    await expect(card("Ana")).toHaveCount(owner === "Salva" ? 1 : 0);
    await arrow("Mostrar hermanos de " + owner).click();
    await expect(card(other)).toBeVisible();
  }
  await expect(arrow("Ocultar hermanos de Isabel")).toHaveCount(0);
  for (const width of [2300, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await arrow("Ver solo a mí y a mis padres").click();
    await expect(page.locator(".card")).toHaveCount(3);
    await page.waitForTimeout(330);
    for (const name of ["Yo", "Padre", "Madre"])
      await expect(card(name)).toBeInViewport({
        ratio: width > 900 ? 0.99 : 0.5,
      });
    await expect(page.locator(".zoomBar")).toBeInViewport({ ratio: 0.99 });
    await page.screenshot({ path: ".tmp/parents-" + width + ".png" });
    if (width > 900) {
      // La flecha de hermanos abre también a los padres que los unen.
      await arrow("Mostrar hermanos de Madre").click();
      for (const name of ["Tío", "Abuelo materno", "Abuela materna"])
        await expect(card(name)).toHaveCount(1);
      await expect(page.locator(".card")).toHaveCount(6);
      await arrow("Ver solo a mí y a mis padres").click();
      await expect(page.locator(".card")).toHaveCount(3);
      // Las flechas recuperan cada rama por separado.
      await arrow("Mostrar ascendientes de Madre").click();
      await expect(card("Abuela materna")).toBeVisible();
      await expect(page.locator(".card")).toHaveCount(5);
      await page.screenshot({ path: ".tmp/one-step.png" });
      await arrow("Mostrar hermanos de Madre").click();
      await expect(card("Tío")).toBeVisible();
      await expect(page.locator(".card")).toHaveCount(6);
      // Los tíos aparecen con sus parejas, pero sin sus hijos.
      await arrow("Mostrar ascendientes de Padre").click();
      await expect(page.locator(".card")).toHaveCount(8);
      await arrow("Mostrar hermanos de Padre").click();
      await expect(page.locator(".card")).toHaveCount(12);
      await expect(card("Óscar")).toBeVisible();
      await expect(card("Mikel")).toHaveCount(0);
      await page.screenshot({ path: ".tmp/steps.png" });
      // Cerrar y volver a abrir una rama conserva lo que había dentro.
      await arrow("Ocultar ascendientes de Padre").click();
      await expect(page.locator(".card")).toHaveCount(6);
      await arrow("Mostrar ascendientes de Padre").click();
      await expect(page.locator(".card")).toHaveCount(12);
    }
    await arrow("Expandir todo").click();
    await expect(card("Yo")).toBeInViewport();
    await expect(arrow("Expandir todo")).toHaveCount(0);
  }
});

test("Comprimir también recoge a la pareja y a los hijos", async ({ page }) => {
  const t = demo();
  t.me = "n2";
  await seed(page, t);
  await page.getByLabel("Ver solo a mí y a mis padres").click();
  await expect(page.locator(".card")).toHaveCount(3);
  await page.waitForTimeout(330);
  await page.screenshot({ path: ".tmp/parents-couple.png" });
  await page.getByLabel("Mostrar parejas de Claudia Ruiz").click();
  await expect(page.locator(".card")).toHaveCount(4);
  await page.getByLabel(/Mostrar descendientes de .*Claudia Ruiz/).click();
  await expect(page.locator(".card")).toHaveCount(6);
  await page.getByLabel("Mostrar hermanos de Claudia Ruiz").click();
  await expect(page.locator(".card")).toHaveCount(8);
  await page.getByLabel(/Mostrar descendientes de .*Mateo Ruiz/).click();
  await expect(page.locator(".card")).toHaveCount(9);
});

test("Crear a una persona no descomprime el árbol", async ({ page }) => {
  await seed(page, demo());
  await page.getByLabel("Ver solo a mí y a mis padres").click();
  await expect(page.locator(".card")).toHaveCount(3);
  for (const [i, [action, name]] of [
    ["hijo", "Nora"],
    ["hermano", "Bruno"],
  ].entries()) {
    await page.getByLabel("Volver a mí").click();
    await page.waitForTimeout(330);
    await page.locator(".mine").hover();
    await page.getByLabel("Añadir familiar a Inés López").click();
    await page
      .getByRole("button", { name: "Añadir " + action, exact: true })
      .click();
    await page.getByLabel("Nombre *").fill(name);
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Añadir " + action, exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: new RegExp("^" + name) }),
    ).toBeVisible();
    await expect(page.locator(".card")).toHaveCount(4 + i);
  }
  await page.getByLabel("Deshacer").click();
  await expect(page.locator(".card")).toHaveCount(4);
  await page.getByLabel("Expandir todo").click();
  await expect(page.locator(".card")).toHaveCount(10);
});
