import { test, expect } from "@playwright/test";
import { complex } from "./fixture";
test("Cinco anchos, dos temas, árbol vacío y 1.000 personas", async ({
  page,
}) => {
  test.setTimeout(80000);
  await page.goto("/");
  await expect(page.getByText("Tu árbol es privado")).toBeVisible();
  await expect(page.locator("input[placeholder]")).toHaveCount(0);
  const favicon = await page.locator("link[rel=icon]").getAttribute("href");
  expect((await page.request.get(favicon!)).ok()).toBe(true);
  await page.getByText("Crear cuenta").click();
  await expect(page.locator("input[placeholder]")).toHaveCount(0);
  await expect(page.getByText("Tu árbol es privado")).toBeVisible();
  await page
    .getByLabel("Correo electrónico")
    .fill(crypto.randomUUID() + "@example.com");
  await page.getByLabel("Nombre de usuario", { exact: true }).fill("pantallas");
  await page
    .locator('input[autocomplete="new-password"]')
    .fill(crypto.randomUUID());
  const auth = page.waitForResponse((r) =>
    r.url().endsWith("/auth-with-password"),
  );
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  const { token } = await (await auth).json();
  await expect(page.getByText("Crear mi ficha")).toBeVisible();
  for (const size of [0, 1000]) {
    if (size) {
      const response = await page.request.put("/api/raices/tree", {
        data: { revision: 0, tree: complex(size) },
        headers: { Authorization: token },
      });
      expect(response.ok()).toBe(true);
    }
    for (const width of [1920, 1440, 768, 390, 360]) {
      await page.setViewportSize({ width, height: width > 900 ? 960 : 800 });
      await page.reload();
      for (const theme of ["dark", "light"]) {
        await expect(page.locator(".workspace")).toBeVisible();
        if ((await page.locator("html").getAttribute("data-theme")) !== theme)
          await page.getByLabel("Cambiar tema").click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        if (!size) {
          await expect(page.getByText("Crear mi ficha")).toBeInViewport({
            ratio: 1,
          });
          await expect(page.getByText("Importar GEDCOM")).toBeInViewport({
            ratio: 1,
          });
          await expect(page.getByRole("button")).toHaveCount(4);
        } else {
          await expect(page.locator(".mine")).toBeInViewport({ ratio: 0.99 });
          await expect(page.locator(".zoomBar")).toBeInViewport({
            ratio: 0.99,
          });
          await expect(page.locator(".mine .avatar svg")).toBeVisible();
          await expect(page.locator(".mine .card")).toHaveCSS(
            "border-left-width",
            "2px",
          );
          await expect(page.locator(".mine .card")).not.toHaveCSS(
            "box-shadow",
            "none",
          );
          const bounds = await page
            .locator("header button,.tools button,.search .field")
            .evaluateAll((els) =>
              els
                .map((e) => e.getBoundingClientRect())
                .filter((b) => b.width > 0)
                .sort((a, b) => a.left - b.left)
                .map((b) => [b.left, b.right]),
            );
          for (let i = 1; i < bounds.length; i++)
            expect(bounds[i][0] + 1).toBeGreaterThanOrEqual(bounds[i - 1][1]);
        }
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
        await page.screenshot({
          path: ".tmp/screen-" + size + "-" + width + "-" + theme + ".png",
          animations: "disabled",
        });
      }
    }
  }
});
