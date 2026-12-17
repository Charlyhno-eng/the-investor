import { it, expect } from "vitest";
import { attribution } from "../../src/features/portfolio/attribution";
import { migrateJournal } from "../../src/features/portfolio/portfolioJournal";
const start = "2026-01-01",
  mid = "2026-01-02",
  end = "2026-01-03";
const purchase = (id: string) => ({
  id: "buy-" + id,
  assetId: id,
  name: id,
  date: "2025-12-30",
  quantity: 1,
  price: 100,
  fees: 0,
  side: "buy" as const,
});
const info = {
  factors: { [start]: 1, [mid]: 1, [end]: 1 },
  dividends: {},
  quoted: false,
  coverage: null,
};
it("links daily returns, counts sold holdings, execution and fees", () => {
  const journal = migrateJournal({
    quantities: { b: 1 },
    trades: [
      purchase("a"),
      purchase("b"),
      {
        id: "s",
        assetId: "a",
        name: "A",
        date: mid,
        side: "sell",
        quantity: 1,
        price: 112,
        fees: 2,
      },
    ],
  });
  const result = attribution(
    journal,
    {
      a: [
        [start, 100],
        [mid, 115],
      ],
      b: [
        [start, 100],
        [mid, 100],
        [end, 110],
      ],
    },
    { a: info, b: info },
    start,
    end,
  );
  expect(result.rows.find((r) => r.id === "a")).toMatchObject({
    closed: true,
    net: 10,
    price: 12,
    fees: 2,
    points: 5,
  });
  expect(result.performance).toBeCloseTo(15.5);
  expect(result.rows.reduce((s, r) => s + r.points, 0)).toBeCloseTo(
    result.performance,
  );
});
it("separates currency and ex-dividend income without counting buys as gains", () => {
  const journal = migrateJournal({
    quantities: { a: 2 },
    trades: [
      purchase("a"),
      {
        id: "b",
        assetId: "a",
        name: "A",
        date: mid,
        side: "buy",
        quantity: 1,
        price: 88,
        fees: 1,
      },
    ],
  });
  const result = attribution(
    journal,
    {
      a: [
        [start, 100],
        [mid, 88],
      ],
    },
    {
      a: {
        ...info,
        factors: { [start]: 1, [mid]: 0.8 },
        dividends: { [mid]: 2 },
      },
    },
    start,
    end,
  );
  const row = result.rows[0];
  expect(row.fx).toBeCloseTo(-20);
  expect(row.price).toBeCloseTo(8);
  expect(row.net).toBe(-11);
  expect(result.performance).toBeCloseTo((-11 / 188) * 100);
});
it("excludes stale positions and manual quantity changes", () => {
  const journal = migrateJournal({
    quantities: { a: 1, b: 1, c: 1 },
    trades: [purchase("a"), purchase("b")],
  });
  journal.adjustments.push({ assetId: "a", sequence: 1, date: mid, delta: 1 });
  const result = attribution(
    journal,
    {
      a: [
        [start, 100],
        [mid, 110],
      ],
      b: [["2025-01-01", 50]],
    },
    { a: info, b: info },
    start,
    end,
  );
  expect(result.excluded).toEqual(["b"]);
  expect(result.rows).toHaveLength(0);
  expect(result.undocumented.sort()).toEqual(["a", "c"]);
});
