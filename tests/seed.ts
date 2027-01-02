import { expect, type Page } from "@playwright/test";
import { type Tree, empty, fresh } from "../src/model";
export function demo() {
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
    data: {
      email,
      username: "test" + crypto.randomUUID().slice(0, 12),
      password,
      passwordConfirm: password,
    },
  });
  await page.goto("/");
  await page.getByLabel("Correo o nombre de usuario").fill(email);
  await page.locator('input[autocomplete="current-password"]').fill(password);
  const auth = page.waitForResponse((r) =>
    r.url().endsWith(api + "auth-with-password"),
  );
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  const response = await auth;
  await expect(page.getByText("Crear mi ficha")).toBeVisible();
  const { token } = await response.json();
  const saved = await page.request.put("/api/raices/tree", {
    data: { tree: t, revision: 0 },
    headers: { Authorization: token },
  });
  expect(saved.ok()).toBe(true);
  await page.reload();
  await expect(page.locator(".card").first()).toBeVisible();
}
