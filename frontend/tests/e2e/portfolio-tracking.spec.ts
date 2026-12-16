import { expect, test } from "@playwright/test";
import { mockApi } from "./fixtures";

test("records exact execution prices and persists a manually corrected average", async ({
  page,
}, testInfo) => {
  await mockApi(page);
  await page.addInitScript(() => {
    localStorage.setItem("investor-quantities", '{"yf-test":2}');
  });
  const historyStarts: string[] = [];
  await page.route("**/api/portfolio/account-history", (route) => {
    historyStarts.push(route.request().postDataJSON().start);
    return route.fulfill({
      json: {
        status: "ready",
        unavailable: [],
        histories: {
          "yf-test": [
            ["2026-01-02", 50],
            ["2026-01-05", 60],
            ["2026-02-02", 70],
          ],
        },
      },
    });
  });
  await page.clock.setFixedTime(new Date("2026-02-01T12:00:00Z"));
  await page.goto("/markets/portfolio");
  await expect(
    page.getByLabel("Évolution de la valeur des titres en euros"),
  ).toBeVisible();
  const opening = () =>
    page.evaluate(() =>
      JSON.parse(
        localStorage.getItem("investor-positions-history-opening") ?? "null",
      ),
    );
  expect(await opening()).toEqual({ date: "2026-02-01", value: 160 });
  expect(historyStarts).toEqual([]);
  await page.screenshot({
    path: testInfo.outputPath("positions.png"),
    fullPage: true,
  });
  const quantity = page.getByLabel("Quantité Action test", { exact: true });
  await expect(quantity).not.toBeVisible();
  await page.getByText("Liste des positions", { exact: true }).click();
  await expect(quantity).toHaveValue("2");
  const average = page.getByRole("button", {
    name: "Modifier le prix moyen d’achat de Action test",
  });
  const row = page.getByRole("row").filter({ has: average });
  const averageInput = page.getByLabel("Prix moyen d’achat de Action test (€)");
  await average.click();
  await expect(averageInput).toBeFocused();
  await averageInput.press("Escape");
  await expect(average).toBeFocused();
  await average.click();
  await averageInput.fill("100.01");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(row.locator(".negative")).toContainText("-20,01 %");
  await average.click();
  await averageInput.fill("40.12");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(average).toContainText("40,12");
  await expect(row.locator(".positive")).toContainText("+99,4 %");

  const tracking = page.getByRole("tab", { name: "Suivi et opérations" });
  await tracking.click();
  await expect(
    page.getByText("Performance réelle du portefeuille"),
  ).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath("operations.png"),
    fullPage: true,
  });
  await page
    .getByRole("combobox", { name: "Actif", exact: true })
    .selectOption("yf-test");
  await page.getByLabel("Quantité", { exact: true }).fill("2");
  await page.getByLabel("Prix exécuté (€ par unité)").fill("59.875");
  await page.getByRole("button", { name: "Enregistrer l’achat" }).click();
  const history = page.getByRole("region", { name: "Opérations", exact: true });
  await expect(history).toContainText("59,875");

  await page.getByRole("button", { name: "Vendre", exact: true }).click();
  await page.getByLabel("Quantité", { exact: true }).fill("5");
  await page.getByLabel("Prix exécuté (€ par unité)").fill("64.125");
  await page.getByRole("button", { name: "Enregistrer la vente" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "dépasse la quantité détenue",
  );
  await page.getByLabel("Quantité", { exact: true }).fill("1");
  await page.getByRole("button", { name: "Enregistrer la vente" }).click();
  await expect(history).toContainText("64,125");
  await history
    .getByRole("button", { name: "Corriger la vente de Action test" })
    .click();
  await page.getByLabel("Prix exécuté (€ par unité)").fill("64.375");
  await page.getByRole("button", { name: "Enregistrer la correction" }).click();
  await expect(history).toContainText("64,375");

  await page.clock.setFixedTime(new Date("2026-02-02T12:00:00Z"));
  await page.reload();
  await expect.poll(() => [...new Set(historyStarts)]).toEqual(["2026-02-02"]);
  expect(await opening()).toEqual({ date: "2026-02-01", value: 160 });
  await page.getByText("Liste des positions", { exact: true }).click();
  await expect(quantity).toHaveValue("3");
  await expect(average).toContainText(/50,00/);
});

test("shows one relative chart in the Bitcoin tab", async ({ page }) => {
  await mockApi(page);
  await page.route("**/api/assets/yf-btc-usd/bitcoin?years=*", (route) =>
    route.fulfill({
      json: {
        status: "ready",
        points: [
          { time: "2025-12-01", value: 100 },
          { time: "2025-12-02", value: 100 },
        ],
      },
    }),
  );
  await page.goto("/assets/yf-btc-usd");
  await page.getByRole("tab", { name: "Face au Bitcoin" }).click();
  await expect(
    page.getByLabel("Performance relative au Bitcoin, base 100"),
  ).toBeVisible();
  const requested = page.waitForRequest(
    "**/api/assets/yf-btc-usd/bitcoin?years=3",
  );
  await page.getByRole("button", { name: "3 ans", exact: true }).click();
  await requested;
});

test("portfolio history opens on a week and supports calendar months and years", async ({
  page,
}) => {
  await mockApi(page);
  await page.clock.setFixedTime(new Date("2026-03-31T12:00:00Z"));
  await page.addInitScript(() => {
    localStorage.setItem("investor-quantities", '{"yf-test":2}');
    localStorage.setItem(
      "investor-positions-history-opening",
      '{"date":"2020-01-01","value":100}',
    );
  });
  let start = "";
  await page.route("**/api/portfolio/account-history", (route) => {
    start = route.request().postDataJSON().start;
    return route.fulfill({
      json: {
        status: "ready",
        histories: {
          "yf-test": [
            [start, 50],
            ["2026-03-31", 60],
          ],
        },
        unavailable: [],
      },
    });
  });
  await page.goto("/markets/portfolio");
  const group = page.getByRole("group", { name: "Période de valorisation" });
  const dates = {
    "7 jours": "2026-03-24",
    "1 mois": "2026-02-28",
    "6 mois": "2025-09-30",
    "1 an": "2025-03-31",
    "3 ans": "2023-03-31",
    "5 ans": "2021-03-31",
  };
  await expect(group.getByRole("button")).toHaveText(Object.keys(dates));
  for (const [name, date] of Object.entries(dates)) {
    const button = group.getByRole("button", { name, exact: true });
    if (name !== "7 jours") await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => start).toBe(date);
    await expect(
      page.getByLabel("Évolution de la valeur des titres en euros"),
    ).toBeVisible();
  }
});
