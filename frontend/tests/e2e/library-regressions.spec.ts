import { test, expect } from "@playwright/test";
import { mockApi, stock } from "./fixtures";

test("the asset view reuses prefetched history until the catalogue revision changes", async ({
  page,
}) => {
  await mockApi(page);
  let revision = "initial";
  let historyRequests = 0;
  await page.route("**/api/assets", (route) =>
    route.fulfill({ json: [{ ...stock, data_revision: revision }] }),
  );
  await page.route("**/api/assets/yf-test/history?**", (route) => {
    historyRequests++;
    return route.fulfill({
      json: [
        { time: "2022-03-08", value: 100 },
        { time: "2022-03-09", value: 100 },
        { time: "2022-03-10", value: revision === "initial" ? 110 : 120 },
      ],
    });
  });
  await page.goto("/markets/stock");
  const asset = page.getByRole("link", { name: /Action test/ });
  await asset.focus();
  await expect.poll(() => historyRequests).toBe(1);
  await asset.click();
  await expect(page.locator(".quote-change")).toContainText("+10 %");
  await expect(page.locator(".quote-change")).toContainText(
    "sur la période complète",
  );
  await page.getByRole("button", { name: "Actions", exact: true }).click();
  await asset.click();
  await expect(page.locator(".quote-change")).toContainText("+10 %");
  expect(historyRequests).toBe(1);

  await page.getByRole("button", { name: "Actions", exact: true }).click();
  revision = "corrected";
  const updated = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/api/assets",
  );
  await page.getByRole("button", { name: "Actualiser", exact: true }).click();
  await updated;
  await asset.click();
  await expect(page.locator(".quote-change")).toContainText("+20 %");
  expect(historyRequests).toBe(2);
});

test("a removed imported stock can be restored repeatedly and after reload", async ({
  page,
}) => {
  await mockApi(page);
  await page.route("**/api/stocks/search?*", (route) =>
    route.fulfill({
      json: {
        results: [
          {
            symbol: "TEST",
            name: "Action test",
            exchange: "Paris",
            imported: true,
          },
        ],
        warning: null,
      },
    }),
  );
  const imports: unknown[] = [];
  await page.route("**/api/asset-imports", (route) => {
    imports.push(route.request().postDataJSON());
    return route.fulfill({
      status: 202,
      json: { status: "completed", asset_id: stock.id, id: null },
    });
  });
  await page.goto(`/assets/${stock.id}`);
  for (let i = 0; i < 2; i++) {
    page.once("dialog", (dialog) => dialog.accept());
    await page
      .getByRole("button", { name: "Retirer Action test de la liste" })
      .click();
    await page.getByRole("button", { name: "Actions", exact: true }).click();
    await expect(page.locator(".asset-list a")).toHaveCount(0);
    await page.reload();
    await page.getByRole("button", { name: "Portfolio", exact: true }).click();
    await page
      .locator(".library-heading")
      .getByRole("button", { name: "Ajouter une action" })
      .click();
    await page.getByRole("textbox", { name: "Nom ou symbole" }).fill("TEST");
    await page.getByRole("button", { name: /Action test.*Réajouter/ }).click();
    await page.getByRole("button", { name: "Réajouter à la liste" }).click();
    await expect(page.locator(".asset-detail h1")).toContainText("Action test");
    await expect(page.locator(".asset-library h2")).toContainText("Actions");
    await expect(page.locator(".asset-list a[aria-current=page]")).toHaveText(
      /Action test/,
    );
    await page.reload();
    await expect(page.locator(".asset-detail h1")).toContainText("Action test");
    expect(
      await page.evaluate(() =>
        JSON.parse(localStorage.getItem("investor-removed-assets") ?? "[]"),
      ),
    ).toEqual([]);
  }
  expect(imports).toEqual([
    { symbol: "TEST", category: "stock" },
    { symbol: "TEST", category: "stock" },
  ]);
});
