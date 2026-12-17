import { test, expect } from "@playwright/test";
import { mockApi, stock } from "./fixtures";

test("la description présente le métier de l’entreprise et son site", async ({
  page,
}) => {
  await mockApi(page);
  await page.route("**/api/assets", (route) =>
    route.fulfill({
      json: [{ ...stock, id: "yf-tpro.mi", name: "Technoprobe" }],
    }),
  );
  await page.goto("/markets/stock");
  await page.getByRole("link", { name: /Technoprobe/ }).click();
  await page.getByRole("tab", { name: "Description" }).click();
  const panel = page.getByRole("tabpanel");
  await expect(panel).toContainText("puces défectueuses");
  await expect(panel.getByRole("paragraph")).toHaveCount(4);
  await expect(panel.getByRole("listitem")).toHaveCount(3);
  await expect(
    panel.getByRole("link", { name: /Site officiel/ }),
  ).toHaveAttribute("href", "https://www.technoprobe.com");
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
});

for (const [id, name, terms] of [
  [
    "yf-race.mi",
    "Ferrari",
    ["Lamborghini", "McLaren", "Formule 1", "collectionneurs"],
  ],
  ["yf-asml.as", "ASML", ["Nikon", "EUV", "TSMC", "NVIDIA"]],
  ["yf-ho.pa", "Thales", ["Rafale", "Honeywell", "sonars", "satellites"]],
] as const) {
  test("Position concurrentielle de " + name, async ({ page }) => {
    await mockApi(page);
    await page.route("**/api/assets", (route) =>
      route.fulfill({ json: [{ ...stock, id, name }] }),
    );
    await page.goto("/markets/stock");
    await page.getByRole("link", { name: new RegExp(name) }).click();
    await page.getByRole("tab", { name: "Description" }).click();
    const panel = page.getByRole("tabpanel");
    for (const word of terms) await expect(panel).toContainText(word);
    await expect(
      panel.getByRole("link", { name: "Document de référence" }),
    ).toHaveAttribute("href", /^https:/);
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
  });
}

test("Nouvelle action avec résumé importé et sociétés comparables", async ({
  page,
}) => {
  await mockApi(page);
  const imported = {
    ...stock,
    industry: "Industrial Machinery",
    business_summary: "Makes precision tools.",
    summary_date: "2026-12-01",
  };
  await page.route("**/api/assets", (route) =>
    route.fulfill({
      json: [
        imported,
        { ...imported, id: "yf-peer", name: "Autre fabricant" },
        { ...stock, id: "yf-none", name: "Banque" },
      ],
    }),
  );
  await page.goto("/markets/stock");
  await page.getByRole("link", { name: /Action test/ }).click();
  await page.getByRole("tab", { name: "Description" }).click();
  const panel = page.getByRole("tabpanel");
  await expect(panel).toContainText("Makes precision tools.");
  await expect(panel).toContainText("Autre fabricant");
  await expect(panel).not.toContainText("Banque");
  await expect(panel).toContainText("Fiche automatique");
});

test("fiche personnalisée, annulation et retour à la fiche automatique", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/assets/yf-test");
  const open = async () =>
    page.getByRole("tab", { name: "Description" }).click();
  await open();
  const edit = page.getByRole("button", { name: "Modifier la fiche" });
  await edit.click();
  await page.getByLabel("Introduction").fill("Mon analyse de cette société");
  await page
    .getByLabel("Position et concurrence")
    .fill("Une concurrence locale");
  await page.getByLabel("Avantages et limites").fill("Des brevets exclusifs");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await page.reload();
  await open();
  const panel = page.getByRole("tabpanel");
  await expect(panel).toContainText("Une concurrence locale");
  await expect(panel).toContainText("Des brevets exclusifs");
  await edit.click();
  await page.getByLabel("Introduction").fill("Brouillon");
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(panel).toContainText("Mon analyse de cette société");
  await edit.click();
  await page
    .getByRole("button", { name: "Rétablir la fiche par défaut" })
    .click();
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(panel).not.toContainText("Des brevets exclusifs");
});
