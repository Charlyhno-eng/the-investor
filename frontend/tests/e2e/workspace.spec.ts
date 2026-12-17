import { test, expect } from "@playwright/test";
import { mockApi, stock } from "./fixtures";

for (const [id, available] of [
  ["yf-test", true],
  ["yf-btc-usd", true],
  ["wb-gold", false],
  ["bond-fr", false],
] as const) {
  test(`regression availability for ${id}`, async ({ page }) => {
    await mockApi(page);
    await page.goto(`/assets/${id}`);
    await expect(page.locator(".chart-panel canvas").first()).toBeVisible();
    await expect(
      page.getByRole("tab", { name: "HMM", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("tab", { name: "Régression", exact: true }),
    ).toHaveCount(available ? 1 : 0);
  });
}

test("opens the workspace without selecting an asset, including after reload", async ({
  page,
}) => {
  const { historyRequests } = await mockApi(page);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Portfolio", exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".asset-list [aria-current]")).toHaveCount(0);
  expect(historyRequests).toHaveLength(0);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Portfolio", exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  expect(historyRequests).toHaveLength(0);
});

test("selects assets explicitly and returns home via the brand", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/");
  await expect(
    page
      .locator(".header-actions")
      .getByRole("button", { name: "Ajouter une action" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Actions", exact: true }).click();
  await page.getByRole("link", { name: /Action test/ }).click();
  await expect(page).toHaveURL(/\/assets\/yf-test$/);
  await expect(page.locator(".chart-panel canvas").first()).toBeVisible();
  await expect(page.locator(".asset-subtitle")).toContainText("France");
  await page.getByRole("link", { name: /the investor/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".asset-detail")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Portfolio", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Matières premières", exact: true })
    .click();
  await expect(page).toHaveURL(/\/markets\/commodity$/);
  await expect(page.locator(".asset-detail")).toHaveCount(0);
});

test("narrow navigation and keyboard tabs keep their targets in view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await mockApi(page);
  await page.goto("/assets/yf-btc-usd");
  const rail = page.getByRole("navigation", { name: "Catégories d’actifs" });
  await expect(
    rail.getByRole("button", { name: "Obligations" }),
  ).toBeInViewport();
  const tabs = page.getByRole("tablist", { name: "Vue de l’actif" });
  const price = tabs.getByRole("tab", { name: "Vue du marché" });
  const last = tabs.getByRole("tab", { name: "Frontières d’efficience" });
  await expect(last).toBeInViewport();
  await price.focus();
  await price.press("ArrowLeft");
  await expect(last).toBeFocused();
  await expect(price).toHaveAttribute("aria-selected", "true");
  await last.press("Enter");
  await expect(last).toHaveAttribute("aria-selected", "true");
  await expect(
    page.getByRole("tabpanel", { name: "Frontières d’efficience" }),
  ).toBeVisible();

  await rail.getByRole("button", { name: "Stratégie" }).click();
  await page
    .getByRole("textbox", { name: "Nouvelle stratégie" })
    .fill(
      "Répartition internationale du patrimoine et suivi de toutes les positions",
    );
  await page.getByRole("button", { name: "Créer une stratégie" }).click();
  await expect(
    page.getByRole("tab", { name: "Validation historique" }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});

test("library search handles accents and the chart tooltip stays in the viewport", async ({
  page,
}) => {
  await mockApi(page);
  await page.route("**/api/assets", (route) =>
    route.fulfill({ json: [{ ...stock, name: "Société test" }] }),
  );
  await page.goto("/markets/stock");
  const search = page.getByRole("textbox", {
    name: "Rechercher un actif local",
  });
  await expect(search).toBeVisible();
  await page.keyboard.press("/");
  await expect(search).toBeFocused();
  await search.fill("  societe  ");
  await page.getByRole("link", { name: /Société test/ }).click();
  const help = page.getByRole("button", {
    name: "Définition : Repères de dividendes",
  });
  await help.focus();
  const tooltip = page.getByRole("tooltip");
  await expect(tooltip).toBeVisible();
  expect(
    await tooltip.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      return (
        bounds.left >= 0 &&
        bounds.right <= innerWidth &&
        bounds.top >= 0 &&
        bounds.bottom <= innerHeight
      );
    }),
  ).toBe(true);
  await help.press("Escape");
  await expect(tooltip).toHaveCount(0);
});
