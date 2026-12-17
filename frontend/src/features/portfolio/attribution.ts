import {
  addQuantity,
  chronology,
  type PortfolioJournal,
} from "./portfolioJournal";
import type { ClosingMarks } from "./accountHistory";

export type Breakdown = Record<
  string,
  {
    factors: Record<string, number>;
    dividends: Record<string, number | null>;
    quoted: boolean;
    coverage: [string, string] | null;
  }
>;

// A manual quantity change records the edit date, not an execution.
export function undocumented(journal: PortfolioJournal, end: string) {
  return new Set([
    ...Object.keys(journal.opening).filter((id) => journal.opening[id] > 0),
    ...journal.adjustments
      .filter((a) => a.date <= end && a.delta !== 0)
      .map((a) => a.assetId),
  ]);
}

export function attribution(
  journal: PortfolioJournal,
  histories: ClosingMarks,
  breakdown: Breakdown,
  start: string,
  end: string,
) {
  const missing = undocumented(journal, end);
  const events = chronology(journal).filter(
    (e) => e.date <= end && !missing.has(e.assetId),
  );
  const ids = new Set(events.map((e) => e.assetId));
  const days = new Set([start, end, ...events.map((e) => e.date)]);
  for (const series of Object.values(histories))
    for (const [date] of series) days.add(date);
  for (const info of Object.values(breakdown))
    for (const day of Object.keys(info.dividends)) days.add(day);
  const dates = [...days].filter((d) => d >= start && d <= end).sort();
  const capital = dates.map(() => 0);
  const excluded: string[] = [];
  const rows = [];
  for (const id of ids) {
    let qty = 0;
    const changes = events.filter((e) => e.assetId === id);
    let next = 0;
    while (next < changes.length && changes[next].date <= start)
      qty = addQuantity(qty, changes[next++].delta);
    if (!qty && next === changes.length) continue;
    const info = breakdown[id];
    const series = histories[id] ?? [];
    if (!info || !series.length) {
      excluded.push(id);
      continue;
    }
    const row = {
      id,
      price: 0,
      fx: 0,
      dividends: 0,
      fees: 0,
      net: 0,
      points: 0,
      partial: false,

      closed: false,
    };
    const daily: number[] = [];
    const invested: number[] = [];
    let cursor = -1,
      previous = 0,
      previousRate = 0,
      valid = true;
    for (const [i, day] of dates.entries()) {
      while (cursor + 1 < series.length && series[cursor + 1][0] <= day)
        cursor++;
      const [stamp, close] = series[cursor] ?? ["", 0];
      const factor = info.factors[stamp];
      const held = qty;
      let cash = 0,
        fees = 0,
        buys = 0;
      while (next < changes.length && changes[next].date === day) {
        const { trade, delta } = changes[next++];
        const flow = delta * (trade?.price ?? close);
        cash += flow;
        buys += Math.max(0, flow);
        fees += trade?.fees ?? 0;
        qty = addQuantity(qty, delta);
      }
      if (
        (held || qty || cash || fees) &&
        (!factor || Date.parse(day) - Date.parse(stamp) > 7 * 86400000)
      ) {
        valid = false;
        break;
      }
      if (i > 0) {
        // Revalue yesterday's exposure at today's FX before attributing price moves.
        const fx =
          held && previousRate
            ? held * previous * (factor / previousRate - 1)
            : 0;
        const change = qty * close - held * previous - cash;
        const dividend = held * (info.dividends[day] ?? 0);
        if (
          held &&
          info.quoted &&
          (!info.coverage ||
            day < info.coverage[0] ||
            stamp > info.coverage[1] ||
            info.dividends[day] === null)
        )
          row.partial = true;
        row.fx += fx;
        row.price += change - fx;
        row.dividends += dividend;
        row.fees += fees;
        daily[i] = change + dividend - fees;
        invested[i] = held * previous + buys;
        row.net += daily[i];
      }
      previous = close;
      previousRate = factor;
    }
    if (!valid) {
      excluded.push(id);
      continue;
    }
    row.closed = qty === 0;
    invested.forEach((value, i) => (capital[i] += value));
    rows.push({ row, daily });
  }
  // Link contributions with the portfolio growth index at each day's open.
  let index = 1;
  for (let i = 1; i < dates.length; i++) {
    if (!capital[i]) continue;
    const scale = index / capital[i];
    for (const { row, daily } of rows) {
      const contribution = daily[i] * scale;
      row.points += 100 * contribution;
      index += contribution;
    }
  }
  return {
    rows: rows.map((r) => r.row).sort((a, b) => b.net - a.net),
    excluded,
    undocumented: [...missing],
    performance: (index - 1) * 100,
  };
}
