import { expect, test } from "@playwright/test";
import { mockApi, stock } from "./fixtures";

test("the library can be collapsed without resetting the search or active view", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/assets/yf-test");
  const search = page.getByRole("textbox", {
    name: "Rechercher un actif local",
  });
  await search.fill("Action");
  const tab = page.getByRole("tab", { name: "Momentum", exact: true });
  await tab.click();
  const toggle = page.getByRole("button", { name: "Masquer le volet" });
  await toggle.click();
  await expect(search).toBeHidden();
  await expect(tab).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("/");
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("Action");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
});

test("the catalogue uses available columns and keeps favorites beside each quote", async ({
  page,
  isMobile,
}) => {
  await mockApi(page);
  const assets = Array.from({ length: 12 }, (_, i) => ({
    ...stock,
    id: "yf-test-" + i,
    name: "Action internationale à nom très long " + i,
    last_value: 123456.78,
  }));
  await page.route("**/api/assets", (r) => r.fulfill({ json: assets }));
  await page.goto("/markets/stock");
  const cards = page.locator(".asset-list-item");
  await expect(cards).toHaveCount(12);
  for (const width of isMobile ? [320, 390] : [768, 1280, 1600]) {
    await page.setViewportSize({ width, height: 800 });
    const layout = await cards.evaluateAll((items) => {
      const first = items[0];
      const rect = (selector: string) =>
        first.querySelector(selector)!.getBoundingClientRect();
      return {
        columns: items.filter(
          (i) =>
            i.getBoundingClientRect().top === first.getBoundingClientRect().top,
        ).length,
        overlap: rect(".list-value").right > rect("button").left,
        overflow:
          document.documentElement.scrollWidth > innerWidth ||
          first.scrollWidth > first.clientWidth,
      };
    });
    expect(layout.overlap).toBe(false);
    expect(layout.overflow).toBe(false);
    expect(layout.columns).toBeGreaterThanOrEqual(width >= 1280 ? 3 : 1);
  }
});

test("the selected scenario stays in view on a narrow screen", async ({
  page,
}) => {
  await mockApi(page);
  await page.route("**/api/simulation/scenarios", (route) =>
    route.fulfill({
      json: ["first", "covid", "last"].map((id) => ({
        id,
        name: id,
        start: "2020-01",
        tone: "stress",
        description: "Choc",
      })),
    }),
  );
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/markets/simulation");
  await expect(
    page.getByRole("button", { name: /covid/, pressed: true }),
  ).toBeInViewport({ ratio: 0.98 });
});

test("catalogue layout keeps the search and asset links", async ({ page }) => {
  await mockApi(page);
  await page.goto("/markets/stock");
  const search = page.getByRole("textbox", {
    name: "Rechercher un actif local",
  });
  await search.fill("Action");
  const link = page.locator(".asset-list a").first();
  await expect(link).toBeVisible();
  const href = await link.getAttribute("href");
  for (const name of ["Liste", "Grille"]) {
    const button = page.getByRole("button", { name, exact: true });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(search).toHaveValue("Action");
    await expect(link).toHaveAttribute("href", href!);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(page.viewportSize()!.width);
  }
});

test("portfolio heading stays whole and toggle follows the right panel", async ({
  page,
  isMobile,
}) => {
  await mockApi(page);
  await page.goto("/");
  const heading = page.locator(".library-heading h2");
  await expect(heading).toContainText("Portfolio");
  for (const width of isMobile ? [320, 390] : [768, 1280, 1536, 1680, 1920]) {
    await page.setViewportSize({ width, height: 820 });
    const lines = await heading.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el.firstChild!);
      return range.getClientRects().length;
    });
    expect(lines).toBe(1);
    const toggle = page.locator(".library-toggle");
    const rect = await toggle.boundingBox();
    expect(rect!.x + rect!.width / 2).toBeGreaterThan(width / 2);
    await toggle.click();
    await expect(page.locator("#library")).toBeHidden();
    await toggle.click();
    await expect(heading).toBeVisible();
  }
});

test("dashboard chart stays stable after layout and library changes", async ({
  page,
}) => {
  await mockApi(page);
  await page.addInitScript(() =>
    localStorage.setItem("investor-quantities", '{"yf-test":9}'),
  );
  await page.goto("/");
  const chart = page.locator(".positions-history .history-chart");
  await expect(chart.locator("canvas").first()).toBeVisible();
  await expect(page.locator(".allocation-slice")).toHaveCount(1);
  for (const width of [1120, 1240, 1280, 1400, 1536]) {
    await page.setViewportSize({ width, height: 820 });
    await page.locator(".library-toggle").click();
    expect(
      await page
        .locator(".navigation")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
    const heights = await chart.evaluate(async (el) => {
      const samples = [];
      for (let i = 0; i < 8; i++) {
        await new Promise(requestAnimationFrame);
        samples.push(el.clientHeight);
      }
      return samples.slice(2);
    });
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(1);
  }
});

test("period extremes follow the selected asset range", async ({ page }) => {
  await mockApi(page);
  await page.goto("/assets/yf-test");
  const dates = page.locator(".period-range time");
  await expect(dates).toHaveCount(2);
  const initialLow = await dates.first().getAttribute("datetime");
  await page.getByRole("button", { name: "1A", exact: true }).click();
  await expect(dates.first()).not.toHaveAttribute("datetime", initialLow!);
  for (const date of await dates.evaluateAll((items) =>
    items.map((el) => el.getAttribute("datetime")),
  )) {
    expect(date! >= "2021-03-10" && date! <= stock.last_date).toBe(true);
  }
});
