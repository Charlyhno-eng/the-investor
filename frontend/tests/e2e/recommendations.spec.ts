import { expect, test } from "@playwright/test";
import { mockApi } from "./fixtures";

test("keeps analysis off the portfolio’s main tab bar", async ({ page }) => {
  await mockApi(page);
  await page.goto("/markets/portfolio");
  const mainTabs = page.getByRole("tablist", { name: "Vues du Portfolio" });
  await expect(mainTabs.getByRole("tab")).toHaveText([
    "Positions",
    "Attribution de performance",
    "Suivi et opérations",
    "Comptes bancaires",
    "Analyse",
  ]);
  await mainTabs.getByRole("tab", { name: "Analyse", exact: true }).click();
  await expect(
    page.getByRole("tablist", { name: "Outils d’analyse" }).getByRole("tab"),
  ).toHaveText([
    "Projection du modèle",
    "Corrélations",
    "Frontières d’efficience",
    "Risque et versements",
  ]);
});
