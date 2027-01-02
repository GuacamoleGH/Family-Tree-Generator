import { test, expect } from "@playwright/test";
test.use({
  hasTouch: true,
  isMobile: true,
  viewport: { width: 390, height: 844 },
});
test("La sesión de móvil se mantiene entre pestañas y revoca el acceso al salir", async ({
  page,
  context,
}) => {
  const password = crypto.randomUUID();
  await page.goto("/");
  await page.getByText("Crear cuenta").click();
  await page
    .getByLabel("Correo electrónico")
    .fill(crypto.randomUUID() + "@example.com");
  await page.getByLabel("Nombre de usuario", { exact: true }).fill("movil");
  await page.locator('input[autocomplete="new-password"]').fill(password);
  await page.getByRole("button", { name: "Crear cuenta" }).tap();
  await expect(page.getByText("Crear mi ficha")).toBeVisible();
  const second = await context.newPage();
  await second.clock.install();
  await second.goto("/");
  await expect(second.getByText("Crear mi ficha")).toBeVisible();
  await page.close();
  const beat = second.waitForResponse(
    (r) => r.url().endsWith("/api/raices/session") && r.status() === 204,
  );
  await second.clock.fastForward(61000);
  await beat;
  await second.close();
  const reopened = await context.newPage();
  await reopened.goto("/");
  await expect(reopened.getByText("Crear mi ficha")).toBeVisible();
  const other = await context.newPage();
  await other.goto("/");
  await expect(other.getByText("Crear mi ficha")).toBeVisible();
  await reopened.getByLabel("Menú de usuario").tap();
  const revoke = reopened.waitForResponse(
    (r) => r.request().method() === "DELETE",
  );
  await reopened.getByText("Cerrar sesión").tap();
  expect((await revoke).status()).toBe(204);
  await expect(other.getByText("Iniciar sesión")).toBeVisible();
});
