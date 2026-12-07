import {
  addQuantity,
  chronology,
  type PortfolioJournal,
} from "./portfolioJournal";

export type ClosingMarks = Record<string, [string, number][]>;
export type HistoryOpening = { date: string; value: number };
export const historyOpeningKey = "investor-positions-history-opening";

export function readHistoryOpening(): HistoryOpening | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(historyOpeningKey) ?? "null");
    if (
      typeof saved?.date === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(saved.date) &&
      Number.isFinite(Date.parse(saved.date)) &&
      Number.isFinite(saved.value)
    )
      return { date: saved.date, value: saved.value };
  } catch {
    return undefined;
  }
}

export function openingLine(
  opening: HistoryOpening,
  start: string,
  end: string,
) {
  const first = new Date(`${start}T00:00:00Z`);
  const through = opening.date < end ? opening.date : end;
  if (start > through) return [];
  const points = [{ time: start, value: opening.value }];
  for (
    first.setUTCDate(first.getUTCDate() + 1);
    first.toISOString().slice(0, 10) < through;
    first.setUTCDate(first.getUTCDate() + 1)
  ) {
    const weekday = first.getUTCDay();
    if (weekday !== 0 && weekday !== 6)
      points.push({
        time: first.toISOString().slice(0, 10),
        value: opening.value,
      });
  }
  if (start !== through) points.push({ time: through, value: opening.value });
  return points;
}

// Only use the old ledger when it has an explicit opening cash balance.
export function legacyBrokerCash(journal: PortfolioJournal, day: string) {
  const opening = journal.account?.opening;
  if (!opening || opening.date > day) return undefined;
  let cash = opening.cash;
  for (const trade of journal.trades) {
    if (trade.date <= opening.date || trade.date > day) continue;
    cash +=
      (trade.side === "buy" ? -1 : 1) * trade.quantity * trade.price -
      trade.fees;
  }
  for (const flow of journal.account?.flows ?? []) {
    if (flow.date > opening.date && flow.date <= day)
      cash += flow.kind === "withdrawal" ? -flow.amount : flow.amount;
  }
  return cash;
}

export function positionsHistory(
  journal: PortfolioJournal,
  marks: ClosingMarks,
  start: string,
  end: string,
  unavailable: string[] = [],
) {
  const excluded = new Set(unavailable);
  const positions = new Map(
    Object.entries(journal.opening).filter(
      ([id, quantity]) => quantity > 0 && !excluded.has(id),
    ),
  );
  const events = chronology(journal).filter(
    ({ assetId }) => !excluded.has(assetId),
  );
  const dates = new Set(events.map(({ date }) => date));
  for (const series of Object.values(marks))
    for (const [day] of series) dates.add(day);
  const cursors = new Map<string, number>();
  const points: { time: string; value: number }[] = [];
  const gaps: string[] = [];
  let eventIndex = 0;
  let hasHeldPositions = positions.size > 0;
  for (const day of [...dates].sort()) {
    if (day > end) break;
    while (eventIndex < events.length && events[eventIndex].date <= day) {
      const { assetId, delta } = events[eventIndex++];
      const quantity = addQuantity(positions.get(assetId) ?? 0, delta);
      if (quantity > 0) {
        positions.set(assetId, quantity);
        hasHeldPositions = true;
      } else positions.delete(assetId);
    }
    if (day < start || !hasHeldPositions) continue;

    const earliest = new Date(Date.parse(day) - 7 * 86400_000)
      .toISOString()
      .slice(0, 10);
    let value = 0;
    let complete = true;
    for (const [id, quantity] of positions) {
      const series = marks[id] ?? [];
      let cursor = cursors.get(id) ?? -1;
      while (cursor + 1 < series.length && series[cursor + 1][0] <= day)
        cursor++;
      cursors.set(id, cursor);
      const mark = series[cursor];
      if (!mark || mark[0] < earliest) {
        complete = false;
        break;
      }
      value += mark[1] * quantity;
    }
    if (complete && Number.isFinite(value)) points.push({ time: day, value });
    else gaps.push(day);
  }
  return { points, gaps };
}
