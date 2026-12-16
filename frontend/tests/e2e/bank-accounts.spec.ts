import { test, expect } from "@playwright/test";
import { mockApi } from "./fixtures";

test("bank accounts persist, update the portfolio summary and stay outside analytics", async ({
  page,
}, testInfo) => {
  await mockApi(page);
  await page.addInitScript(() => {
    if (!localStorage.getItem("investor-favorites")) {
      localStorage.setItem(
        "investor-favorites",
        JSON.stringify({ "yf-test": "gold" }),
      );
      localStorage.setItem(
        "investor-quantities",
        JSON.stringify({ "yf-test": 2.5 }),
      );
    }
  });
  const holdings: unknown[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/portfolio/analytics"))
      holdings.push(request.postDataJSON().holdings);
  });
  await page.goto("/markets/portfolio");
  const total = page.getByRole("region", { name: "Synthèse du compte" });
  await expect(total).toContainText(/200,00\s*€/);
  await page.getByRole("tab", { name: "Comptes bancaires" }).click();
  await page
    .getByRole("button", { name: "Ajouter un compte", exact: true })
    .click();
  await page.getByLabel("Nom du compte").fill("Compte courant");
  await page.getByLabel("Solde (€)").fill("1250.50");
  await expect(page.getByLabel("Date du solde")).toHaveCount(0);
  await page.getByRole("button", { name: "Ajouter le compte" }).click();
  await page
    .getByRole("button", { name: "Ajouter un compte", exact: true })
    .click();
  await page.getByLabel("Nom du compte").fill("Découvert");
  await page.getByLabel("Solde (€)").fill("-50");
  await page.getByRole("button", { name: "Ajouter le compte" }).click();
  await expect(total).toContainText("Patrimoine renseigné");
  await expect(total).toContainText(/1\s*400,50\s*€/);
  await expect(total).toContainText(/200,00\s*€/);
  await page.reload();
  await page.getByRole("tab", { name: "Comptes bancaires" }).click();
  await expect(page.locator(".bank-account-list li")).toHaveCount(2);
  await expect(page.locator(".bank-account-group header")).toContainText(
    /1\s*200,50\s*€/,
  );
  await expect(page.locator(".bank-overdraft")).toContainText(/-50,00\s*€/);
  await page
    .getByRole("button", { name: "Modifier Compte courant", exact: true })
    .click();
  await expect(
    page.getByRole("form", { name: "Modifier le compte" }),
  ).toBeVisible();
  await expect(page.getByLabel("Date du solde")).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath("account-editor.png"),
    fullPage: true,
  });
  await page.getByLabel("Solde (€)").fill("2000");
  await page.getByLabel("Type de compte").selectOption("broker");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await page
    .getByRole("button", { name: "Supprimer Découvert", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "Liquidités courtier", exact: true }),
  ).toContainText("Compte courant");
  await expect(total).toContainText("Patrimoine total");
  await expect(total).toContainText(/2\s*200,00\s*€/);
  await page.screenshot({
    path: testInfo.outputPath("accounts.png"),
    fullPage: true,
  });
  expect(holdings).toContainEqual([{ asset_id: "yf-test", quantity: 2.5 }]);
  for (const value of holdings as { asset_id: string; quantity: number }[][])
    for (const position of value)
      expect(position).toEqual({ asset_id: "yf-test", quantity: 2.5 });
});

test("the existing BoursoBank PEA balance is editable under broker cash without double counting", async ({
  page,
}) => {
  await mockApi(page);
  await page.addInitScript(() => {
    if (localStorage.getItem("investor-bank-accounts")) return;
    localStorage.setItem(
      "investor-bank-accounts",
      JSON.stringify([
        {
          id: "pea",
          name: "BoursoBank PEA reste",
          balance: 125,
          kind: "bank",
          balanceDate: "2025-11-18",
        },
        { id: "current", name: "Compte courant", balance: 500 },
      ]),
    );
  });
  await page.goto("/markets/portfolio");
  const summary = page.getByRole("region", { name: "Synthèse du compte" });
  const cash = summary
    .getByText("Liquidités courtier", { exact: true })
    .locator("..");
  const bank = summary
    .getByText("Comptes bancaires", { exact: true })
    .locator("..");
  await expect(cash).toContainText(/125,00\s*€/);
  await expect(bank).toContainText(/500,00\s*€/);
  await cash.getByRole("button", { name: "BoursoBank PEA reste" }).click();
  await expect(page.getByLabel("Nom du compte")).toHaveValue(
    "BoursoBank PEA reste",
  );
  await expect(page.getByLabel("Type de compte")).toHaveValue("broker");
  await page.getByLabel("Solde (€)").fill("250.50");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(cash).toContainText(/250,50\s*€/);
  await expect(bank).toContainText(/500,00\s*€/);
  const accounts = page.getByRole("region", { name: "Comptes et liquidités" });
  await expect(accounts.getByText("18 nov. 2025")).toHaveCount(0);
  await expect(
    accounts.getByText("BoursoBank PEA reste", { exact: true }),
  ).toHaveCount(1);
  await cash.getByRole("button", { name: "BoursoBank PEA reste" }).click();
  await expect(page.getByLabel("Solde (€)")).toHaveValue("250.5");
});
