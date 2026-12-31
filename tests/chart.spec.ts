import { test, expect, type Page } from "@playwright/test";
import { type Tree, empty, fresh } from "../src/model";
import { complex } from "./fixture";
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
    data: { email, password, passwordConfirm: password },
  });
  const response = await page.request.post(api + "auth-with-password", {
    data: { identity: email, password },
  });
  const { token } = await response.json();
  const saved = await page.request.put("/api/raices/tree", {
    data: { tree: t, revision: 0 },
    headers: { Authorization: token },
  });
  expect(saved.ok()).toBe(true);
  await page.goto("/");
  await page.getByPlaceholder("tu@correo.com").fill(email);
  await page.getByPlaceholder("Tu contraseña").fill(password);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page.locator(".card").first()).toBeVisible();
}
test("Ramas, zoom y búsqueda", async ({ page }) => {
  await seed(page, demo());
  await expect(page.locator(".card")).toHaveCount(9);
  await page.waitForTimeout(380);
  await page.screenshot({ path: ".tmp/tree.png", animations: "disabled" });
  await page.getByLabel("Ocultar hermanos de Inés López").click();
  await expect(page.locator(".card")).toHaveCount(8);
  await page.getByLabel("Mostrar hermanos de Inés López").click();
  await expect(page.locator(".card")).toHaveCount(9);
  await page.getByLabel("Acercar").click();
  await page.getByPlaceholder("Buscar persona").fill("sofia");
  await page.locator(".results button").first().click();
  await expect(page.locator(".chosen strong")).toHaveText("Sofía Ruiz");
  await page.getByLabel("Volver a mí").click();
  await page.getByLabel("Ajustar a pantalla").click();
});
test("Navegación real con mil fichas", async ({ page }) => {
  await seed(page, complex(1000));
  await page.getByPlaceholder("Buscar persona").fill("p980");
  await page.locator(".results button").first().click();
  await expect(page.locator(".chosen strong")).toHaveText("p980");
  await page.getByLabel("Ajustar a pantalla").click();
  await expect(page.locator(".card")).toHaveCount(1000);
});
