import { test, expect } from "@playwright/test";
import { mockApi } from "./fixtures";
test("attribution en euros et en points", async ({ page }) => {
  await mockApi(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "investor-portfolio-journal",
      JSON.stringify({
        quantities: { "yf-test": 2 },
        trades: [
          {
            id: "buy",
            assetId: "yf-test",
            name: "Action test",
            date: "2026-01-03",
            side: "buy",
            price: 90,
            fees: 0,
            quantity: 2,
          },
        ],
      }),
    ),
  );
  await page.clock.setFixedTime(new Date("2026-10-05T12:00:00Z"));
  await page.route("**/api/portfolio/account-history", (route) => {
    const { start } = route.request().postDataJSON();
    return route.fulfill({
      json: {
        status: "ready",
        histories: {
          "yf-test": [
            [start, 100],
            ["2026-10-05", 110],
          ],
        },
        unavailable: [],
        breakdown: {
          "yf-test": {
            factors: { [start]: 1, "2026-10-05": 1 },
            dividends: {},
            quoted: false,
            coverage: null,
          },
        },
      },
    });
  });
  await page.goto("/markets/portfolio");

  await page.getByRole("tab", { name: "Attribution de performance" }).click();
  const panel = page.locator(".attribution");
  await panel.getByRole("button", { name: "Sur une période" }).click();
  await expect(panel).toContainText(/20,00\s*€/);
  await expect(panel).toContainText("+10 pts");
  await panel.getByRole("button", { name: "1 mois", exact: true }).click();
  await expect(panel).toContainText("+10 pts");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("quantité seule, prix moyen sans date et historique exclu", async ({
  page,
}) => {
  await mockApi(page);
  await page.addInitScript(() =>
    localStorage.setItem("investor-quantities", '{"yf-test":2}'),
  );
  await page.goto("/markets/portfolio");
  await page.getByRole("tab", { name: "Attribution de performance" }).click();
  const panel = page.getByRole("region", {
    name: "Attribution de performance",
  });
  await expect(panel).toContainText("Non calculable");
  await expect(panel).toContainText("Prix d’achat manquant");
  await panel.getByRole("button", { name: /Modifier le prix moyen/ }).click();
  await panel.getByLabel(/Prix moyen d’achat de/).fill("90");
  await panel.getByRole("button", { name: "Enregistrer" }).click();
  await panel.getByRole("button", { name: /Voir le calcul de/ }).click();
  await expect(panel).toContainText(
    /Valeur actuelle 160,00\s*€ − coût d’achat 180,00\s*€ = -20,00/,
  );
  await panel.getByRole("button", { name: "Sur une période" }).click();
  await expect(panel).toContainText("Aucun historique complet");
  await expect(panel).not.toContainText("pts");
});
test("tri par résultat et détail par titre", async ({ page }, info) => {
  await mockApi(page);
  await page.addInitScript(() => {
    const quantities = { "yf-test": 2, "yf-btc-usd": 1 };
    localStorage.setItem(
      "investor-portfolio-journal",
      JSON.stringify({
        quantities,
        opening: quantities,
        openingPrices: { "yf-test": 90, "yf-btc-usd": 50 },
        trades: [],
        adjustments: [],
      }),
    );
  });
  await page.goto("/markets/portfolio");
  await page.getByRole("tab", { name: "Attribution de performance" }).click();
  const first = page.locator(".current-toggle").first();
  await expect(first).toContainText("Bitcoin");
  await page.getByLabel("Trier par").selectOption("loss");
  await expect(first).toContainText("Action test");
  await first.click();
  await expect(page.locator(".current-details")).toContainText(
    "Valeur actuelle",
  );
  const view = page.locator(".current-titles");
  expect(await view.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await view.screenshot({ path: info.outputPath("titres.png"), scale: "css" });
});
