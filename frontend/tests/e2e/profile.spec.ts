import { test, expect } from "@playwright/test";
import { mockApi } from "./fixtures";

test("imports an existing portfolio and shares changes across isolated browsers", async ({
  page,
  browser,
}) => {
  const profile = { revision: 0, values: {} };
  const other = await browser.newPage();
  try {
    await mockApi(page, profile);
    await mockApi(other, profile);
    await page.addInitScript(() => {
      if (!localStorage.getItem("investor-profile-migrated")) {
        localStorage.setItem("investor-quantities", '{"yf-test":9}');
        localStorage.setItem("investor-favorites", '{"yf-test":"gold"}');
      }
    });
    const held = "Détenu · Passer en watchlist";
    await page.goto("/assets/yf-test");
    await expect(
      page.getByRole("button", { name: held, exact: true }),
    ).toBeVisible();
    await other.goto("/assets/yf-test");
    await other.getByRole("button", { name: held, exact: true }).click();
    await expect.poll(() => profile.revision).toBe(2);
    expect(
      await other.evaluate(() => localStorage.getItem("investor-quantities")),
    ).toBe('{"yf-test":9}');
    await page.reload();
    await expect(
      page.getByRole("button", {
        name: "Watchlist · Retirer des favoris",
        exact: true,
      }),
    ).toBeVisible();
  } finally {
    await other.close();
  }
});

test("keeps the shared version and backs up conflicting local quantities", async ({
  page,
}) => {
  const profile = {
    revision: 3,
    values: { "investor-quantities": '{"yf-test":8}' },
  };
  await mockApi(page, profile);
  await page.addInitScript(() =>
    localStorage.setItem("investor-quantities", '{"yf-test":2}'),
  );
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.goto("/assets/yf-test");
  await page.waitForFunction(
    () => localStorage.getItem("investor-profile-migrated") === "1",
  );
  const backup = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((key) =>
      key.startsWith("investor-profile-backup-"),
    );
    return key && JSON.parse(localStorage.getItem(key)!);
  });
  expect(backup.source["investor-quantities"]).toBe('{"yf-test":2}');
  expect(backup.shared["investor-quantities"]).toBe('{"yf-test":8}');
  expect(
    await page.evaluate(() => localStorage.getItem("investor-quantities")),
  ).toBe('{"yf-test":8}');
});

test("an already open empty portfolio picks up a later import", async ({
  page,
}) => {
  const profile = {
    revision: 1,
    values: {
      "investor-positions-history-opening": '{"date":"2026-01-01","value":0}',
    },
  };
  await mockApi(page, profile);
  await page.goto("/markets/portfolio");
  await expect(
    page.getByText("Liste des positions", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".asset-list a")).toHaveCount(0);
  Object.assign(profile.values, {
    "investor-quantities": '{"yf-test":9}',
    "investor-favorites": '{"yf-test":"gold"}',
  });
  profile.revision++;
  await expect(page.locator(".asset-list a")).toHaveCount(1, {
    timeout: 10000,
  });
  await page.getByText("Liste des positions", { exact: true }).click();
  await expect(
    page.getByLabel("Quantité Action test", { exact: true }),
  ).toHaveValue("9");
});
