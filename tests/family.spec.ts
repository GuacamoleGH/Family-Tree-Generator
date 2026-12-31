import { test, expect } from "@playwright/test";
test("Ficha, apellidos, vínculos y papelera en móvil", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Crear cuenta").click();
  await page
    .getByPlaceholder("tu@correo.com")
    .fill(crypto.randomUUID() + "@example.com");
  await page.getByPlaceholder("Mínimo 10 caracteres").fill(crypto.randomUUID());
  await btn("Crear cuenta").click();
  await btn("Crear mi ficha").click();
  await page.getByLabel("Nombre *").fill("Andrea");
  await page.getByLabel("Primer apellido").fill("Vega");
  await page.getByLabel("Segundo apellido").fill("Soto");
  await btn("Guardar persona").click();
  await page.getByText("Andrea Vega Soto", { exact: false }).first().click();
  await btn("Madre").click();
  await expect(page.getByLabel("Primer apellido")).toHaveValue("Soto");
  await page.getByLabel("Nombre *").fill("Ana");
  await btn("Guardar persona").click();
  await page.getByText("Ana Soto", { exact: false }).first().click();
  await btn("Editar").click();
  await page.getByLabel("Notas").fill("Ficha ficticia");
  await btn("Guardar persona").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await page.getByText("Ana Soto", { exact: false }).first().click();
  await expect(page.getByText("Ficha ficticia")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await btn("Eliminar persona").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await btn("Papelera").click();
  await btn("Recuperar a Ana Soto").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByText("Ana Soto", { exact: false }).first(),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});
