import { expect, it } from "vitest";
import {
  legacyBrokerCash,
  openingLine,
  positionsHistory,
} from "../../src/features/portfolio/accountHistory";
import {
  changeTrade,
  migrateJournal,
} from "../../src/features/portfolio/portfolioJournal";

it("keeps all displayed dates before the tracking start at the stored valuation", () => {
  const opening = { date: "2026-12-07", value: 21958.88 };
  expect(openingLine(opening, "2026-12-03", "2026-12-09")).toEqual([
    { time: "2026-12-03", value: opening.value },
    { time: "2026-12-04", value: opening.value },
    { time: "2026-12-07", value: opening.value },
  ]);
  expect(openingLine(opening, "2026-12-08", "2026-12-09")).toEqual([]);
});

it("replays trades at their dates and leaves gaps for missing prices", () => {
  const opening = migrateJournal({
    quantities: { a: 2, yield: 1 },
    trades: [],
  });
  const bought = changeTrade(opening, {
    id: "buy",
    assetId: "b",
    name: "B",
    date: "2025-01-03",
    side: "buy",
    price: 100,
    quantity: 1,
    fees: 1,
  });
  const sold = changeTrade(bought, {
    id: "sell",
    assetId: "a",
    name: "A",
    date: "2025-01-05",
    side: "sell",
    price: 100,
    quantity: 2,
    fees: 0,
  });
  expect(
    positionsHistory(
      sold,
      {
        a: [
          ["2025-01-01", 10],
          ["2025-01-02", 11],
        ],
        b: [
          ["2025-01-04", 5],
          ["2025-01-05", 6],
        ],
      },
      "2025-01-02",
      "2025-01-05",
      ["yield"],
    ),
  ).toEqual({
    points: [
      { time: "2025-01-02", value: 22 },
      { time: "2025-01-04", value: 27 },
      { time: "2025-01-05", value: 6 },
    ],
    gaps: ["2025-01-03"],
  });
});

it("preserves the amount from a legacy, explicitly funded brokerage ledger", () => {
  const initial = migrateJournal({ quantities: {}, trades: [] });
  expect(legacyBrokerCash(initial, "2025-01-04")).toBeUndefined();
  const funded = {
    ...initial,
    account: { opening: { date: "2025-01-02", cash: 100 }, flows: [] },
  };
  const traded = changeTrade(funded, {
    id: "buy",
    assetId: "a",
    name: "A",
    date: "2025-01-03",
    side: "buy",
    price: 20,
    quantity: 2,
    fees: 1,
  });
  expect(legacyBrokerCash(traded, "2025-01-04")).toBe(59);
});
