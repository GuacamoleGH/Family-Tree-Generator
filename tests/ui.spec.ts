import { test, expect } from "@playwright/test";
test("Registro, tema y acceso con correo o nombre de usuario", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("Crear cuenta")).toBeVisible();
  await page.screenshot({ path: ".tmp/login.png" });
  await page.getByText("Crear cuenta").click();
  const email = crypto.randomUUID() + "@example.com",
    password = crypto.randomUUID();
  await page.getByLabel("Correo electrónico").fill(email);
  const field = page.getByLabel("Nombre de usuario", { exact: true });
  await expect(field).toHaveAttribute("required", "");
  await field.fill("Árbol_12");
  await page.locator('input[autocomplete="new-password"]').fill(password);
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByLabel("Menú de usuario")).toBeVisible();
  await page.getByLabel("Cambiar tema").click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByLabel("Menú de usuario").click();
  await page.getByRole("button", { name: "Mi cuenta" }).click();
  await page.getByLabel("Cerrar panel de cuenta").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByLabel("Menú de usuario").click();
  await page.getByRole("button", { name: "Mi cuenta" }).click();
  const username = page.getByRole("textbox", { name: "Nombre de usuario" });
  await expect(username).toHaveValue("árbol_12");
  const login = async (identity: string) => {
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await page.getByLabel("Correo o nombre de usuario").fill(identity);
    await page.locator('input[autocomplete="current-password"]').fill(password);
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
    await page.getByLabel("Menú de usuario").click();
    await page.getByRole("button", { name: "Mi cuenta" }).click();
    await expect(page.getByText(email)).toBeVisible();
  };
  await login("ÁRBOL_12");
  await username.fill("Rama.Sur");
  await page.getByText("Guardar nombre de usuario").click();
  await expect(page.getByRole("status")).toContainText("Nombre guardado");
  await login("RAMA.SUR");
  await expect(username).toHaveValue("rama.sur");
  await login(email);
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "Borrar mi cuenta" }).click();
  await expect(page.getByText(email)).toBeVisible();
  await page.getByLabel("Cerrar panel de cuenta").click();
  await page.route(
    "**/api/collections/trees/records*",
    (route) => route.abort(),
    { times: 1 },
  );
  await page.reload();
  await page.getByRole("button", { name: "Volver a intentar" }).click();
  await page.getByRole("button", { name: "Crear mi ficha" }).click();
  await page.getByLabel("Nombre *").fill("Elena");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Añadir persona" })
    .click();
  await page.locator(".mine .card").click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Eliminar persona" }).click();
  await expect(page.getByText("Crear mi ficha")).toBeVisible();
  await page.getByLabel("Menú de usuario").click();
  await page.getByRole("button", { name: "Papelera" }).click();
  await page.getByRole("button", { name: "Recuperar a Elena" }).click();
  await expect(page.locator(".card strong")).toHaveText("Elena");
  await page.getByLabel("Menú de usuario").click();
  await page.getByRole("button", { name: "Mi cuenta" }).click();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await page.getByLabel("Correo o nombre de usuario").fill("rama.sur");
  await page.getByText("¿Has olvidado tu contraseña?").click();
  await expect(page.getByLabel("Correo electrónico")).toHaveValue("");
});
