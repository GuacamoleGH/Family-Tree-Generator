import { test, expect } from "@playwright/test";
test.use({
  hasTouch: true,
  isMobile: true,
  viewport: { width: 360, height: 740 },
});
test("Lugares locales sin tildes, teclado, tacto y texto libre", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Crear cuenta").tap();
  await page
    .getByLabel("Correo electrónico")
    .fill(crypto.randomUUID() + "@example.com");
  await page
    .getByLabel("Nombre de usuario", { exact: true })
    .fill("ubicaciones");
  await page
    .locator('input[autocomplete="new-password"]')
    .fill(crypto.randomUUID());
  await page.getByRole("button", { name: "Crear cuenta" }).tap();
  await page.getByText("Crear mi ficha").tap();
  const place = page.getByLabel("Lugar de nacimiento", { exact: true });
  expect(
    (
      await page.request.post("/api/raices/places", { data: { q: "mal" } })
    ).status(),
  ).toBe(401);
  await place.fill("Mál");
  await expect(
    page.getByRole("option", {
      name: "Málaga, Andalucía, España",
      exact: true,
    }),
  ).toBeInViewport();
  await page.route(
    "**/api/raices/places",
    (route) =>
      route.fulfill({
        status: 503,
        json: { message: "Lugares no disponibles" },
      }),
    { times: 1 },
  );
  await place.fill("no disponible");
  await expect(page.getByText("Lugares no disponibles")).toBeInViewport();
  await place.fill("gu");
  await expect(
    page.getByRole("option").filter({ hasText: "España" }).first(),
  ).toBeVisible();
  await place.fill("guaro, malaga");
  const label = "Guaro, Málaga, Andalucía, España";
  await expect(
    page.getByRole("option", { name: label, exact: true }),
  ).toBeVisible();
  await place.press("ArrowDown");
  await place.press("Enter");
  await expect(place).toHaveValue(label);
  await page.getByLabel("Estado").selectOption("dead");
  const death = page.getByLabel("Lugar de defunción", { exact: true });
  await death.fill("guaro");
  await page.getByRole("option", { name: label, exact: true }).tap();
  await expect(death).toHaveValue(label);
  await death.fill("Una aldea antigua");
  await page.getByLabel("Nombre *").fill("Luz");
  await page.getByRole("dialog").getByText("Añadir persona").tap();
  await page.locator(".mine .card").tap();
  await expect(page.getByText("Una aldea antigua")).toBeVisible();
});
