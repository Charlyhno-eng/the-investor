import { test, expect } from "@playwright/test";
import { mockApi } from "./fixtures";
test("visual tour", async ({ page }, info) => {
  test.skip(!process.env.INVESTOR_SCREENSHOTS);
  test.setTimeout(120000);
  await mockApi(page);
  await page.addInitScript(() => {
    localStorage.setItem("investor-quantities", '{"yf-test":9}');
    localStorage.setItem("investor-favorites", '{"yf-btc-usd":"silver"}');
  });
  let n = 0;
  async function shot() {
    await page.waitForTimeout(260);
    await page.screenshot({
      fullPage: true,
      path: info.outputPath(String(++n).padStart(2, "0") + ".png"),
    });
    expect
      .soft(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      )
      .toBeLessThanOrEqual(1);
  }
  for (const path of [
    "",
    "assets/yf-test",
    "assets/yf-btc-usd",
    "assets/wb-gold",
    "assets/bond-fr",
    "markets/watchlist",
    "markets/strategy",
    "markets/simulation",
    "markets/stock",
    "markets/crypto",
    "markets/commodity",
    "markets/etf",
    "markets/currency",
    "markets/bond",
  ]) {
    await page.goto("/" + path);
    await page.locator(".category-rail").waitFor();
    await page.waitForTimeout(400);
    await shot();
    const tabs = page.locator(".detail-tabs").first().getByRole("tab");
    for (let i = 1; i < (await tabs.count()); i++) {
      await tabs.nth(i).click({ timeout: 2000 });
      await shot();
    }
    if (path === "markets/strategy") {
      await page
        .getByLabel("Nouvelle stratégie", { exact: true })
        .fill("Essai visuel");
      await page
        .getByRole("button", { name: "Créer une stratégie", exact: true })
        .click();
      await page
        .getByLabel("Ajouter un actif", { exact: true })
        .selectOption("yf-test");
      await page.getByRole("button", { name: "Ajouter", exact: true }).click();
      for (let i = 0; i < (await tabs.count()); i++) {
        await tabs.nth(i).click();
        await shot();
      }
    }
  }
});
