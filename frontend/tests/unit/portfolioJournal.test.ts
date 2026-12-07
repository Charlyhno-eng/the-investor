import { describe, expect, it } from "vitest";
import {
  adjustQuantity,
  changeTrade,
  migrateJournal,
  correctAverageCost,
  today,
  valueJournal,
  type Trade,
} from "../../src/features/portfolio/portfolioJournal";
import type { Asset } from "../../src/lib/types";

const asset = {
  id: "yf-psp5.pa",
  name: "Amundi PSP5",
  metric: "price",
} as Asset;
const trade = (id: string, values: Partial<Trade> = {}): Trade => ({
  id,
  assetId: asset.id,
  name: asset.name,
  side: "buy",
  date: "2025-01-15",
  quantity: 2,
  price: 20,
  fees: 2,
  ...values,
});

describe("portfolio journal", () => {
  it("migrates existing quantities without inventing their cost and replays corrections", () => {
    const buy = trade("buy");
    const sale = trade("sale", {
      side: "sell",
      date: "2025-02-01",
      quantity: 1,
      price: 35,
      fees: 1,
    });
    const journal = migrateJournal({
      quantities: { [asset.id]: 3 },
      trades: [sale, buy],
    });
    expect(journal.opening[asset.id]).toBe(2);
    journal.openingPrices[asset.id] = 10;
    expect(valueJournal(journal).remainingCost[asset.id]).toBe(46.5);
    const original = journal.trades[1];
    const updated = changeTrade(
      journal,
      { ...original, quantity: 1 },
      original,
    );
    expect(updated.quantities[asset.id]).toBe(2);
    expect(valueJournal(updated).remainingCost[asset.id]).toBeCloseTo(28);
  });

  it("rejects a correction that would leave a past sale uncovered even with a later purchase", () => {
    const empty = migrateJournal({ quantities: {}, trades: [] });
    const opened = changeTrade(empty, trade("buy"));
    const sold = changeTrade(
      opened,
      trade("sale", { side: "sell", date: "2025-02-01" }),
    );
    const journal = changeTrade(sold, trade("later", { date: "2025-03-01" }));
    const original = journal.trades[2];
    expect(() =>
      changeTrade(journal, { ...original, quantity: 1 }, original),
    ).toThrow(/dépasse/);
    expect(journal.quantities[asset.id]).toBe(2);
  });

  it("propagates unknown costs across a position adjustment", () => {
    const empty = migrateJournal({ quantities: {}, trades: [] });
    const opened = changeTrade(empty, trade("buy"));
    const sold = changeTrade(
      opened,
      trade("sale", {
        side: "sell",
        date: "2025-02-01",
        quantity: 1,
        price: 35,
        fees: 1,
      }),
    );
    const adjusted = adjustQuantity(sold, asset.id, 2);
    expect(valueJournal(adjusted).remainingCost[asset.id]).toBeNull();
    const original = adjusted.trades[1];
    const updated = changeTrade(
      adjusted,
      { ...original, quantity: 3 },
      original,
    );
    expect(updated.quantities[asset.id]).toBe(3);
  });

  it("keeps a corrected average and weights new purchases at their executed price", () => {
    const journal = migrateJournal({
      quantities: { [asset.id]: 2 },
      trades: [],
    });
    expect(() => correctAverageCost(journal, asset.id, 3, 10)).toThrow(
      /quantité/,
    );
    const corrected = correctAverageCost(journal, asset.id, 2, 10);
    const purchased = changeTrade(
      corrected,
      trade("purchase", { date: today() }),
    );
    expect(valueJournal(purchased).remainingCost[asset.id]).toBe(62);
    const sold = changeTrade(
      purchased,
      trade("sale", {
        date: today(),
        side: "sell",
        quantity: 1,
        price: 99,
      }),
    );
    expect(valueJournal(sold).remainingCost[asset.id]).toBe(46.5);
    expect(sold.trades[0].price).toBe(99);
  });
});
