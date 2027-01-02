import { test, expect } from "@playwright/test";
test.use({ hasTouch: true, isMobile: true });
test("Ficha, apellidos, vínculos y papelera en móvil", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Crear cuenta").click();
  await page
    .getByLabel("Correo electrónico")
    .fill(crypto.randomUUID() + "@example.com");
  await page.getByLabel("Nombre de usuario", { exact: true }).fill("andrea");
  await page
    .locator('input[autocomplete="new-password"]')
    .fill(crypto.randomUUID());
  await btn("Crear cuenta").click();
  await expect(page.getByPlaceholder("Buscar persona")).toHaveCount(0);
  for (const name of ["Papelera", "Deshacer", "Añadir persona"])
    await expect(btn(name)).toHaveCount(0);
  await expect(btn("Exportar")).toHaveCount(0);
  await btn("Crear mi ficha").click();
  await expect(page.getByLabel("Estado")).toHaveValue("alive");
  await expect(btn("Elegir foto")).toBeVisible();
  expect(
    await page
      .getByLabel("Notas")
      .evaluate((el) => el.clientWidth >= el.closest("form")!.clientWidth - 3),
  ).toBe(true);
  await page.getByLabel("Nombre *").fill("Andrea");
  await page.getByLabel("Nacimiento", { exact: true }).fill("31/02/1990");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Añadir persona" })
    .click();
  await expect(page.getByRole("alert")).toContainText("Revisa las fechas");
  await page.getByLabel("Nacimiento", { exact: true }).fill("1990");
  await page.getByLabel("Primer apellido").fill("Vega");
  await page.getByLabel("Segundo apellido").fill("Soto");
  await page.getByLabel("Sexo").selectOption("F");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Añadir persona" })
    .click();
  await page.locator(".viewport").tap({ position: { x: 3, y: 3 } });
  await page.locator(".mine .card").tap();
  await page.getByLabel("Añadir familiar a Andrea Vega Soto").tap();
  const quick = btn("Añadir madre");
  await expect(quick).toHaveCSS("opacity", "1");
  await quick.tap();
  await expect(page.getByLabel("Primer apellido")).toHaveValue("Soto");
  await page.getByLabel("Nombre *").fill("Ana");
  await btn("Añadir madre").click();
  await page.getByText("Ana Soto", { exact: true }).first().click();
  await page.waitForTimeout(330);
  const card = (await page.locator(".chosen .card").boundingBox())!;
  expect(card.y + card.height).toBeLessThan(
    (await page.locator(".panel").boundingBox())!.y,
  );
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(
    740,
  );
  await btn("Editar").click();
  await expect(page.getByLabel("Defunción", { exact: true })).toHaveCount(0);
  await page.getByLabel("Estado").selectOption("dead");
  await page.getByLabel("Defunción", { exact: true }).fill("2020");
  await page.getByLabel("Estado").selectOption("alive");
  await expect(page.getByLabel("Defunción", { exact: true })).toHaveCount(0);
  await page.getByLabel("Notas").fill("Ficha ficticia");
  await page.setViewportSize({ width: 360, height: 390 });
  await expect(page.getByLabel("Notas")).toBeInViewport({ ratio: 0.98 });
  await expect(btn("Guardar cambios")).toBeInViewport({ ratio: 0.98 });
  await expect
    .poll(async () =>
      page.getByLabel("Notas").evaluate((el) => {
        const rect = el.getBoundingClientRect();
        const save = document
          .querySelector(".saveBar")!
          .getBoundingClientRect();
        return rect.bottom <= save.top && save.bottom <= innerHeight + 1;
      }),
    )
    .toBe(true);
  await btn("Guardar cambios").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("Cambios guardados");
  await page.setViewportSize({ width: 360, height: 740 });
  await page.reload();
  await page.getByText("Ana Soto", { exact: true }).first().click();
  await expect(page.getByText("Ficha ficticia")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await btn("Eliminar persona").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await btn("Menú de usuario").tap();
  await btn("Papelera").click();
  await btn("Recuperar a Ana Soto").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByText("Ana Soto", { exact: true }).first(),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );

  await test.step("Menú, zoom con dos dedos y edición de apellidos sugeridos", async () => {
    const session = await page.context().newCDPSession(page);
    for (const width of [1440, 1024, 768, 390, 360]) {
      await page.setViewportSize({ width, height: 800 });
      await page.getByRole("button", { name: "Exportar" }).tap();
      await expect(page.locator(".fileMenu .dropdown")).toBeInViewport({
        ratio: 0.99,
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      await page.getByRole("button", { name: "Exportar" }).tap();
    }
    const percent = async () =>
      parseInt(await page.locator(".zoomBar small").innerText());
    const start = await percent();
    const points = (r: number) => [
      { x: 180 - r, y: 530, id: 1 },
      { x: 180 + r, y: 530, id: 2 },
    ];
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: points(55),
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: points(85),
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect.poll(percent).toBeGreaterThan(start);
    await page.getByLabel("Volver a mí").tap();
    await page.locator(".mine .card").tap();
    const child = page.getByRole("button", {
      name: "Añadir hijo",
      exact: true,
    });
    await child.tap();
    await expect(page.getByLabel("Segundo apellido")).toHaveValue("Vega");
    await page.getByLabel("Segundo apellido").fill("del Valle");
    await page.getByLabel("Nombre *").fill("Leo");
    let saves = 0;
    await page.route("**/api/raices/tree", async (route) => {
      saves++;
      await new Promise((resolve) => setTimeout(resolve, 200));
      await route.continue();
    });
    await child.tap();
    await expect(
      page.getByRole("button", { name: "Guardando…" }),
    ).toBeDisabled();
    await expect(page.locator(".chosen strong")).toHaveText("Leo del Valle");
    expect(saves).toBe(1);
  });
});
