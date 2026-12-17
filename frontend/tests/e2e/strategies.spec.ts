import { test, expect } from "@playwright/test";
import { mockApi } from "./fixtures";

test("independent strategies persist, switch, remove assets and delete", async ({
  page,
}, testInfo) => {
  await mockApi(page);
  await page.addInitScript(() => {
    if (localStorage.getItem("investor-profile-migrated")) return;
    localStorage.setItem(
      "investor-quantities",
      JSON.stringify({ "yf-test": 9 }),
    );
    localStorage.setItem(
      "investor-favorites",
      JSON.stringify({
        "yf-test": "silver",
        "yf-btc-usd": "gold",
        "wb-gold": "silver",
      }),
    );
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Stratégie", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "S&P 500 · Filtre de baisses + cinq modèles",
      exact: true,
      level: 1,
    }),
  ).toBeVisible();
  await page
    .getByLabel("Nouvelle stratégie", { exact: true })
    .fill("Simulation A");
  await page
    .getByRole("button", { name: "Créer une stratégie", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Simulation A", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".positions-table tbody tr")).toHaveCount(0);
  await expect(
    page.getByLabel("Ajouter un actif", { exact: true }).locator("option"),
  ).toHaveText(["Action test", "Bitcoin", "Or"]);
  await page
    .getByLabel("Ajouter un actif", { exact: true })
    .selectOption("yf-test");
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  const quantity = page.locator(".positions-table input").first();
  await expect(quantity).toHaveValue("0");
  await quantity.fill("3");
  await quantity.blur();
  await page.screenshot({
    path: testInfo.outputPath("strategy.png"),
    fullPage: true,
  });
  await page
    .getByLabel("Nouvelle stratégie", { exact: true })
    .fill("Simulation B");
  await page
    .getByRole("button", { name: "Créer une stratégie", exact: true })
    .click();
  await expect(page.locator(".positions-table tbody tr")).toHaveCount(0);
  await page
    .locator(".strategy-list")
    .getByRole("button", { name: "Simulation A", exact: false })
    .click();
  await expect(quantity).toHaveValue("3");
  const composer = page.getByRole("button", {
    name: "Composer la stratégie",
    exact: true,
  });
  await composer.click();
  await expect(composer).toHaveAttribute("aria-expanded", "false");
  await expect(
    page.getByLabel("Ajouter un actif", { exact: true }),
  ).toBeHidden();
  await page
    .getByRole("tab", { name: "Validation historique", exact: true })
    .click();
  await page.getByRole("tab", { name: "Positions", exact: true }).click();
  await expect(composer).toHaveAttribute("aria-expanded", "false");
  await page.reload();
  await expect(composer).toHaveAttribute("aria-expanded", "false");
  await expect(
    page.getByLabel("Ajouter un actif", { exact: true }),
  ).toBeHidden();
  await composer.click();
  await expect(
    page.getByLabel("Ajouter un actif", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Simulation A", exact: true }),
  ).toBeVisible();
  await expect(quantity).toHaveValue("3");
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("investor-quantities")!),
    ),
  ).toEqual({ "yf-test": 9 });
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("investor-favorites")!),
    ),
  ).toEqual({ "yf-test": "silver", "yf-btc-usd": "gold", "wb-gold": "silver" });
  await page
    .getByRole("button", { name: "Action test Retirer de la stratégie" })
    .click();
  await expect(page.locator(".positions-table tbody tr")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Supprimer la stratégie", exact: true })
    .click();
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Simulation A", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Supprimer la stratégie", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirmer la suppression", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Simulation B", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Supprimer la stratégie", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirmer la suppression", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "S&P 500 · Filtre de baisses + cinq modèles",
      exact: true,
      level: 1,
    }),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator(".strategy-list button")).toHaveCount(4);
  await expect(
    page.getByRole("button", { name: "Supprimer la stratégie", exact: true }),
  ).toHaveCount(0);
});

test("simulated portfolio sends its own universe to validation", async ({
  page,
}) => {
  await mockApi(page);
  let assetIds: unknown;
  await page.route("**/api/portfolio/validation", async (route) => {
    assetIds = route.request().postDataJSON().asset_ids;
    await route.fulfill({
      json: { status: "insufficient", message: "Simulation reçue" },
    });
  });
  await page.addInitScript(() =>
    localStorage.setItem(
      "investor-favorites",
      JSON.stringify({ "yf-test": "gold" }),
    ),
  );
  await page.goto("/markets/strategy");
  await page
    .getByLabel("Nouvelle stratégie", { exact: true })
    .fill("Comparaison simulée");
  await page
    .getByRole("button", { name: "Créer une stratégie", exact: true })
    .click();
  await page
    .getByLabel("Ajouter un actif", { exact: true })
    .selectOption("yf-test");
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await page.locator(".positions-table input").first().fill("4");
  await page
    .getByRole("tab", { name: "Validation historique", exact: true })
    .click();
  await page.getByRole("button", { name: "Lancer la validation" }).click();
  await expect(
    page.getByText("Simulation reçue", { exact: true }),
  ).toBeVisible();
  expect(assetIds).toEqual(["yf-test"]);
  for (const name of [
    "Volatilité minimale",
    "Retour à la moyenne",
    "Corrélation minimale",
    "Corrélations",
    "Frontières d’efficience",
  ]) {
    if (["Corrélations", "Frontières d’efficience"].includes(name)) {
      await page.getByRole("tab", { name: "Analyse", exact: true }).click();
      await page.getByRole("tab", { name, exact: true }).click();
    } else
      await page
        .locator(".strategy-method select")
        .selectOption({ label: name });
    await expect(page.locator(".strategy-toolbar")).toHaveCount(0);
    await expect(
      page.getByLabel("Actifs de la stratégie", { exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Comparaison simulée", exact: true }),
    ).toBeVisible();
  }
  await page.getByRole("tab", { name: "Positions", exact: true }).click();
  await expect(page.locator(".strategy-toolbar")).toBeVisible();
  await expect(
    page.getByLabel("Actifs de la stratégie", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".positions-table input").first()).toHaveValue("4");
  for (const name of ["Positions", "Analyse", "Validation historique"]) {
    await expect(page.getByRole("tab", { name, exact: true })).toBeVisible();
  }
});

test("empty watchlist explains availability and keeps import accessible", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/markets/strategy");
  await page
    .getByLabel("Nouvelle stratégie", { exact: true })
    .fill("Watchlist vide");
  await page
    .getByRole("button", { name: "Créer une stratégie", exact: true })
    .click();
  await expect(
    page.getByLabel("Ajouter un actif", { exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Ajouter", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByText("Votre watchlist et votre portfolio sont vides.", {
      exact: false,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Importer un actif", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("locked quantities persist and are sent to every simulation", async ({
  page,
}) => {
  await mockApi(page);
  await page.addInitScript(() => {
    if (!localStorage.getItem("investor-strategies"))
      localStorage.setItem(
        "investor-strategies",
        JSON.stringify([
          {
            id: "locked-test",
            name: "Quantités fixes",
            quantities: { "yf-btc-usd": 1, "yf-test": 4 },
          },
        ]),
      );
  });
  await page.goto("/markets/strategy");
  const quantity = page.getByRole("spinbutton", {
    name: "Quantité Bitcoin",
    exact: true,
  });
  await expect(quantity).toHaveValue("1");
  await page
    .getByRole("button", { name: "Verrouiller Bitcoin", exact: true })
    .click();
  await expect(quantity).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Bitcoin Retirer de la stratégie" }),
  ).toBeDisabled();
  await page.reload();
  await expect(quantity).toHaveValue("1");
  await expect(quantity).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Déverrouiller Bitcoin" }),
  ).toHaveAttribute("aria-pressed", "true");
  const frontier = page.waitForRequest(
    (request) =>
      request.url().endsWith("/portfolio/volatility") &&
      request.method() === "POST",
  );
  await page.getByRole("tab", { name: "Analyse", exact: true }).click();
  await page
    .getByRole("tab", { name: "Frontières d’efficience", exact: true })
    .click();
  expect((await frontier).postDataJSON().locked_asset_ids).toEqual([
    "yf-btc-usd",
  ]);
  await page.getByRole("tab", { name: "Positions", exact: true }).click();
  await page.getByRole("button", { name: "Déverrouiller Bitcoin" }).click();
  await expect(quantity).toBeEnabled();
  await quantity.fill("2");
  await quantity.blur();
  await expect(quantity).toHaveValue("2");
});

test("built-in S&P strategy stays distinct and personal strategy tabs have unique icons", async ({
  page,
}, testInfo) => {
  await mockApi(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "investor-strategies",
      JSON.stringify([
        {
          id: "builtin-cola-pair",
          name: "Coca-Cola / PepsiCo · Arbitrage de paire",
          quantities: {},
          lockedAssetIds: [],
        },
        {
          id: "personal",
          name: "Stratégie 1",
          quantities: {},
          lockedAssetIds: [],
        },
      ]),
    ),
  );
  await page.goto("/markets/strategy");
  const tabs = page.getByRole("tablist", { name: "Vues du Portfolio" });
  await expect(tabs.getByRole("tab", { name: /^S&P 500/ })).toHaveCount(0);
  const icons = await tabs
    .locator("button svg")
    .evaluateAll((elements) => elements.map((element) => element.innerHTML));
  expect(new Set(icons).size).toBe(icons.length);
  await expect(
    page
      .locator(".strategy-list")
      .getByRole("button", { name: /S&P 500 · Régression/ }),
  ).toHaveCount(0);
  await expect(page.locator(".strategy-list .strategy-built-in")).toHaveCount(
    4,
  );
  await expect(
    page.locator(".strategy-list").getByRole("button", { name: /Coca-Cola/ }),
  ).toHaveCount(0);
  const builtIn = page
    .locator(".strategy-list .strategy-built-in")
    .filter({ hasText: "Filtre de baisses + cinq modèles" });
  await expect(
    page.getByText("Incluse dans l’application", { exact: true }),
  ).toHaveCount(0);
  await builtIn.click();
  await expect(builtIn).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("heading", {
      name: "S&P 500 · Filtre de baisses + cinq modèles",
      level: 1,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "S&P 500 · Filtre de baisses + cinq modèles",
      exact: true,
    }),
  ).toHaveCount(1);
  await expect(
    page.getByText("Incluse dans l’application", { exact: true }),
  ).toHaveCount(0);
  const panel = page.getByRole("region", {
    name: "Validation historique",
    exact: true,
  });
  expect(
    await panel.evaluate(
      (element) => element.scrollWidth <= element.clientWidth + 1,
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath("builtin-sp500.png"),
    fullPage: true,
  });
  await expect(
    page.getByRole("button", { name: "Supprimer la stratégie", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Composer la stratégie", exact: true }),
  ).toHaveCount(0);
  await page.reload();
  await expect(builtIn).toBeVisible();
  await expect(page.locator(".strategy-list button")).toHaveCount(5);
  await expect(
    page.locator('button[aria-label="Stratégie"] .rail-count'),
  ).toHaveText("5");
  await page
    .locator(".strategy-list")
    .getByRole("button", { name: /Stratégie 1/ })
    .click();
  await expect(
    page.getByRole("button", { name: "Supprimer la stratégie", exact: true }),
  ).toBeVisible();
});

test("lari basket shows seven targets, signals and the S&P 500 comparison", async ({
  page,
}) => {
  await mockApi(page);
  await page.route("**/api/portfolio/lari", (route) => {
    const { seed, period, fee } = route.request().postDataJSON();
    expect(period).toBe("5");
    expect(fee).toBe(0.005);
    const weights = [0.3125, 0.0625, 0.125, 0.125, 0.125, 0.125, 0.125];
    return route.fulfill({
      json: {
        completed_quarters: 0,
        source_end: "2026-12-17",
        days: ["2026-12-15", "2026-12-16", "2026-12-17"],
        equity: [100, 99, seed ? 111.11 : 102],
        reference: [100, 99, 101],
        strategy: { total: seed ? 11111 : 10200, total_return: 0.02 },
        benchmark: { total: 10100, total_return: 0.01 },
        symbols: [
          "GEL",
          "AI.PA",
          "SU.PA",
          "ASML.AS",
          "SAF.PA",
          "HO.PA",
          "TTE.PA",
        ],
        cash: 0,
        weights,
        scores: [1.2, 0, 0, 0, 0, 0],
        next_weights: weights,
        reviews: [
          {
            signal: "2026-12-15",
            execution: "2026-12-16",
            weights,
            fee: 12,
            triggers: ["AI.PA +2.13 σ"],
          },
        ],
      },
    });
  });
  await page.goto("/markets/strategy");
  await page.getByRole("button", { name: /Lari géorgien/ }).click();
  await expect(page.locator(".strategy-results tbody tr")).toHaveCount(11);
  await expect(page.getByText("Euros sans intérêts")).toHaveCount(0);
  const summary = page.locator(".lari-summary");
  expect(
    await summary.evaluate(
      (el) =>
        el.getBoundingClientRect().height /
        parseFloat(getComputedStyle(el).lineHeight),
    ),
  ).toBeLessThan(1.1);
  await expect(page.locator(".strategy-list")).not.toContainText(
    "Quatre saisons",
  );
  await expect(page.locator(".strategy-list")).not.toContainText(
    "Parité de risque · Multi-actifs",
  );
  await expect(page.locator(".strategy-results")).toContainText(
    "S&P 500 · EUR",
  );
  await expect(page.locator(".season-row")).toHaveCount(9);
  await expect(
    page.locator(".season-row").filter({ hasText: "GEL" }),
  ).toContainText("31,25 %");
  await expect(
    page.locator(".season-row").filter({ hasText: "Air Liquide" }),
  ).toContainText("6,25 %");
  await page.locator(".lari summary").click();
  await expect(page.locator(".lari details")).toContainText("AI.PA +2,13 σ");
  await page.getByRole("tab", { name: "Simulation aléatoire" }).click();
  await expect(page.getByLabel("Mode de génération")).toHaveValue("batch");
  await page.getByLabel("Mode de génération").selectOption("single");
  await expect(
    page.getByRole("button", { name: "Générer un nouveau parcours" }),
  ).toBeVisible();
});

test("CAC 40 compares the ten annual selections with the French index", async ({
  page,
}) => {
  await mockApi(page);
  await page.route("**/api/portfolio/cac40", (route) => {
    expect(route.request().postDataJSON().whole_shares).toBe(false);
    const symbols = "GLE MT HO EN ORA ENGI FGR SAF BNP LR".split(" ");
    const weights = symbols.map(() => 1 / 10);
    return route.fulfill({
      json: {
        completed_quarters: 4,
        source_end: "2026-12-16",
        days: ["2025-12-31", "2026-01-02", "2026-12-16"],
        strategy: { total: 10500 },
        benchmark: { total: 10200 },
        equity: [100, 99, 105],
        reference: [100, 101, 102],
        cash: 0,
        symbols,
        weights,
        reviews: [
          {
            signal: "2025-12-31",
            execution: "2026-01-02",
            fee: 50,
            weights,
            triggers: symbols.map((s) => s + " +5.0%"),
          },
        ],
      },
    });
  });
  await page.goto("/markets/strategy");
  await page.getByRole("button", { name: /Top 10 annuel/ }).click();
  await expect(page.locator(".strategy-results tbody tr")).toHaveCount(11);
  await expect(page.locator(".strategy-results")).toContainText("CAC 40");
  await expect(page.locator(".season-allocation")).toContainText(
    "Société Générale",
  );
  await page.getByText(/Classements annuels/).click();
  await expect(page.locator(".cac-ranking li")).toHaveCount(10);
  await page.getByRole("tab", { name: "Simulation aléatoire" }).click();
  await expect(page.getByLabel("Nombre de parcours")).toBeVisible();
});

test("US annual rotation shows twenty positions and the index", async ({
  page,
}) => {
  await mockApi(page);
  await page.route("**/api/portfolio/sp500-rotation", (route) => {
    expect(route.request().postDataJSON().whole_shares).toBe(false);
    const symbols = Array.from({ length: 20 }, (_, i) => "US" + i);
    const weights = symbols.map(() => 1 / 20);
    return route.fulfill({
      json: {
        completed_quarters: 4,
        source_end: "2026-12-16",
        days: ["2025-12-31", "2026-01-02", "2026-12-16"],
        strategy: { total: 10500 },
        benchmark: { total: 10200 },
        equity: [100, 99, 105],
        reference: [100, 101, 102],
        cash: 0,
        symbols,
        weights,
        reviews: [
          {
            signal: "2025-12-31",
            execution: "2026-01-02",
            fee: 50,
            weights,
            triggers: symbols.map((s) => s + " +5.0%"),
          },
        ],
      },
    });
  });
  await page.goto("/markets/strategy");
  await page.getByRole("button", { name: /Top 20 annuel/ }).click();
  await expect(page.locator(".strategy-results tbody tr")).toHaveCount(11);
  await expect(page.locator(".strategy-results")).toContainText(
    "S&P 500 · EUR",
  );
  await expect(page.locator(".season-allocation")).toContainText("US19");
  await page.getByText(/Classements annuels/).click();
  await expect(page.locator(".cac-ranking li")).toHaveCount(20);
  await page.getByRole("tab", { name: "Simulation aléatoire" }).click();
  await expect(page.getByLabel("Nombre de parcours")).toBeVisible();
});
