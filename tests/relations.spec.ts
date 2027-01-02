import { test, expect } from "@playwright/test";

test("Pareja, filiación, desvincular, corregir y añadir un progenitor adoptivo", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const name = page.getByLabel("Nombre *", { exact: true });
  const dialog = page.getByRole("dialog");
  await page.goto("/");
  await button("Crear cuenta").click();
  await page
    .getByLabel("Correo electrónico")
    .fill(crypto.randomUUID() + "@example.com");
  await page
    .getByLabel("Nombre de usuario", { exact: true })
    .fill("relaciones");
  await page
    .locator('input[autocomplete="new-password"]')
    .fill(crypto.randomUUID());
  await button("Crear cuenta").click();
  await button("Crear mi ficha").click();
  await expect(dialog).toHaveAccessibleName("Crear mi ficha");
  await expect(name).toBeFocused();
  await name.fill("Lara");
  await page
    .getByRole("combobox", { name: "Sexo", exact: true })
    .selectOption("F");
  await page.getByPlaceholder("DD/MM/AAAA o solo año").fill("10/11/2006");
  await page.getByLabel("Lugar de nacimiento").fill("Aldea del Río");
  await dialog.getByText("Añadir persona").click();
  await page.getByLabel("Menú de usuario").click();
  await button("Ajustes").click();
  await page.getByLabel("Fondo del árbol").selectOption("dots");
  await page.getByLabel("Formato de fecha").selectOption("long");
  await page.reload();
  await expect(page.locator(".dotted .canvas")).toBeVisible();
  await button("Lara").click();
  await expect(dialog.getByText("10 de noviembre de 2006")).toBeVisible();
  await expect(dialog.locator(".facts")).toContainText("años");
  await button("Añadir hermano").click();
  const place = page.getByLabel("Lugar de nacimiento");
  await expect(place).toHaveValue("Aldea del Río");
  await place.fill("Otra aldea");
  await name.fill("Rosa");
  await expect(place).toHaveValue("Otra aldea");
  await expect(page.getByLabel("Notas")).toHaveAttribute("rows", "2");
  await page.getByLabel("Cerrar panel").click();
  await button("Lara").click();
  await button("Añadir padre").click();
  await name.fill("Pablo");
  await button("Añadir padre").click();
  await button("Pablo").click();
  await button("Añadir pareja").click();
  await expect(
    page.getByRole("combobox", { name: "Sexo", exact: true }),
  ).toHaveValue("F");
  await expect(
    page.getByLabel("Vincular con").locator("option").last(),
  ).toHaveText("Lara — 10/11/2006");
  await expect(page.getByText("También es madre de:")).toBeVisible();
  await expect(page.getByRole("checkbox")).toBeChecked();
  await name.fill("Ana");
  await button("Añadir pareja").click();
  await expect(page.locator(".card")).toHaveCount(3);
  await page.getByLabel("Volver a mí").click();
  await button("Lara").click();
  await expect(dialog.getByText("Añadir madre")).toHaveCount(0);
  await expect(dialog.getByText("Desvincular")).toHaveCount(0);
  await dialog.locator(".relative .link").filter({ hasText: "Ana" }).click();
  await expect(dialog.locator(".profile h2")).toHaveText("Ana");
  await dialog.locator(".relative .link").filter({ hasText: "Lara" }).click();
  await page.waitForTimeout(330);
  const card = (await page.locator(".chosen").boundingBox())!;
  expect(card.x + card.width / 2).toBeCloseTo(
    (await dialog.boundingBox())!.x / 2,
    0,
  );
  await page.getByLabel("Opciones de relación con Ana").click();
  page.once("dialog", (d) => d.accept());
  await dialog
    .locator(".relative")
    .filter({ hasText: "Ana" })
    .getByText("Desvincular")
    .click();
  await expect(dialog).toHaveCount(0);
  await button("Lara").click();
  await button("Añadir madre").click();
  await expect(page.getByRole("checkbox")).toBeChecked();
  await page.getByLabel("Vincular con").selectOption({ label: "Ana" });
  await button("Vincular persona").click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator(".card")).toHaveCount(3);
  await page.getByLabel("Volver a mí").click();
  await button("Lara").click();
  await button("Editar").click();
  await page.locator("summary").click();
  await page
    .getByRole("combobox", { name: "Progenitor adoptivo", exact: true })
    .selectOption("+");
  await page.getByLabel("Nombre completo").fill("Cris");
  await button("Guardar cambios").click();
  await expect(page.locator(".card")).toHaveCount(4);
  await button("Lara").click();
  await page.getByLabel("Opciones de relación con Cris").click();
  await expect(
    dialog.locator(".relative").filter({ hasText: "Cris" }).locator("select"),
  ).toHaveValue("Adoptiva");
  await page.keyboard.press("Escape");
  await expect(page.locator(".chosen")).toHaveCount(0);
});
