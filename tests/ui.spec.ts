import { test, expect } from "@playwright/test";
test("Registro, sesión y tema", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Crear cuenta")).toBeVisible();
  await page.screenshot({ path: ".tmp/login.png" });
  await page.getByText("Crear cuenta").click();
  await page
    .getByPlaceholder("tu@correo.com")
    .fill(crypto.randomUUID() + "@example.com");
  await page.getByPlaceholder("Mínimo 10 caracteres").fill(crypto.randomUUID());
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByLabel("Mi cuenta")).toBeVisible();
  await page.getByLabel("Cambiar tema").click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByLabel("Mi cuenta").click();
  await page.getByText("Cerrar sesión").click();
  await expect(page.getByText("Crear cuenta")).toBeVisible();
});
