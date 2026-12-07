import type { Quantities } from "./quantities";

export type Trade = {
  id: string;
  assetId: string;
  name: string;
  side: "buy" | "sell";
  date: string;
  quantity: number;
  price: number;
  fees: number;
  sequence?: number;
  reference?: string;
  importedKey?: string;
};

type Adjustment = {
  assetId: string;
  date: string;
  sequence: number;
  delta: number;
};

type CashFlow = {
  id: string;
  date: string;
  kind: "deposit" | "withdrawal" | "dividend";
  amount: number;
};

type AccountSettings = {
  opening?: { date: string; cash: number };
  flows: CashFlow[];
};

export type PortfolioJournal = {
  quantities: Quantities;
  trades: Trade[];
  opening: Quantities;
  openingPrices: Quantities;
  adjustments: Adjustment[];
  account?: AccountSettings;
  costCorrections?: {
    assetId: string;
    date: string;
    sequence: number;
    price: number;
  }[];
};

export const today = () => new Date().toLocaleDateString("sv-SE");

function decimal(value: number) {
  const [mantissa, exponent = "0"] = String(value).split("e");
  const places = mantissa.split(".")[1]?.length ?? 0;
  return {
    digits: BigInt(mantissa.replace(".", "")),
    scale: places - Number(exponent),
  };
}

export function addQuantity(a: number, b: number) {
  const left = decimal(a);
  const right = decimal(b);
  const scale = Math.max(left.scale, right.scale);
  const sum =
    left.digits * 10n ** BigInt(scale - left.scale) +
    right.digits * 10n ** BigInt(scale - right.scale);
  return Number(`${sum}e${-scale}`);
}

function delta(trade: Trade) {
  return trade.side === "buy" ? trade.quantity : -trade.quantity;
}

export function chronology(
  journal: Pick<PortfolioJournal, "trades" | "adjustments">,
) {
  return [
    ...journal.trades.map((trade) => ({
      assetId: trade.assetId,
      date: trade.date,
      sequence: trade.sequence ?? 0,
      delta: delta(trade),
      trade,
    })),
    ...journal.adjustments.map((entry) => ({ ...entry, trade: undefined })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.sequence - b.sequence);
}

export function migrateJournal(
  saved: Pick<PortfolioJournal, "quantities" | "trades"> &
    Partial<PortfolioJournal>,
): PortfolioJournal {
  if (saved.opening && saved.openingPrices && saved.adjustments)
    return {
      ...saved,
      opening: saved.opening,
      openingPrices: saved.openingPrices,
      adjustments: saved.adjustments,
    };

  const trades = saved.trades.map((trade, i) => ({
    ...trade,
    sequence: saved.trades.length - i,
  }));
  const net: Quantities = {};
  const minimum: Quantities = {};
  for (const entry of chronology({ trades, adjustments: [] })) {
    const quantity = addQuantity(net[entry.assetId] ?? 0, entry.delta);
    net[entry.assetId] = quantity;
    minimum[entry.assetId] = Math.min(minimum[entry.assetId] ?? 0, quantity);
  }
  const opening = { ...saved.quantities };
  const adjustments: Adjustment[] = [];
  for (const assetId of Object.keys(net)) {
    const currentQuantity = saved.quantities[assetId] ?? 0;
    opening[assetId] = Math.max(
      addQuantity(currentQuantity, -net[assetId]),
      -minimum[assetId],
      0,
    );
    const adjustment = addQuantity(
      currentQuantity,
      -addQuantity(opening[assetId], net[assetId]),
    );
    if (adjustment)
      adjustments.push({
        assetId,
        date: today(),
        sequence: trades.length + adjustments.length + 1,
        delta: adjustment,
      });
  }
  return { ...saved, trades, opening, openingPrices: {}, adjustments };
}

function nextSequence(journal: PortfolioJournal) {
  return (
    Math.max(
      0,
      ...journal.trades.map(({ sequence }) => sequence ?? 0),
      ...journal.adjustments.map(({ sequence }) => sequence),
      ...(journal.costCorrections ?? []).map(({ sequence }) => sequence),
    ) + 1
  );
}

export function correctAverageCost(
  journal: PortfolioJournal,
  assetId: string,
  quantity: number,
  price: number,
): PortfolioJournal {
  if (quantity <= 0 || journal.quantities[assetId] !== quantity)
    throw new Error("La quantité détenue a changé. Vérifiez la position.");
  if (!Number.isFinite(price) || price <= 0 || price > 1e15)
    throw new Error("Indiquez un prix moyen positif.");
  return {
    ...journal,
    costCorrections: [
      ...(journal.costCorrections ?? []),
      { assetId, date: today(), sequence: nextSequence(journal), price },
    ],
  };
}

export function valueJournal(journal: PortfolioJournal) {
  const quantities = { ...journal.opening };
  const remainingCost: Record<string, number | null> = {};
  for (const [assetId, quantity] of Object.entries(quantities)) {
    const initialPrice = journal.openingPrices[assetId];
    remainingCost[assetId] = !quantity
      ? 0
      : initialPrice === undefined
        ? null
        : initialPrice * quantity;
  }
  const entries = [
    ...chronology(journal),
    ...(journal.costCorrections ?? []),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.sequence - b.sequence);
  for (const entry of entries) {
    if ("price" in entry) {
      remainingCost[entry.assetId] =
        (quantities[entry.assetId] ?? 0) * entry.price;
      continue;
    }
    const { assetId, trade } = entry;
    const previous = quantities[assetId] ?? 0;
    const next = addQuantity(previous, entry.delta);
    if (next < 0 || next > 1e15 || next === previous)
      throw new Error(
        next < 0
          ? `La quantité à vendre dépasse la quantité détenue. Opération du ${entry.date}.`
          : "Cette opération dépasse la précision des quantités enregistrées.",
      );
    quantities[assetId] = next;
    const cost = previous === 0 ? 0 : (remainingCost[assetId] ?? null);
    if (entry.delta > 0) {
      remainingCost[assetId] =
        trade && cost !== null
          ? cost + trade.quantity * trade.price + trade.fees
          : null;
    } else {
      remainingCost[assetId] =
        next === 0 ? 0 : cost === null ? null : cost * (next / previous);
    }
  }
  return { quantities, remainingCost };
}

function validateTrade(trade: Trade) {
  const parsedDate = new Date(`${trade.date}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(trade.date) ||
    !Number.isFinite(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== trade.date ||
    trade.date > today()
  )
    throw new Error(
      "Indiquez une date d’opération valide, au plus tard aujourd’hui.",
    );
  if (
    !Number.isFinite(trade.quantity) ||
    trade.quantity <= 0 ||
    trade.quantity > 1e15 ||
    !Number.isFinite(trade.price) ||
    trade.price <= 0 ||
    trade.price > 1e15 ||
    !Number.isFinite(trade.fees) ||
    trade.fees < 0 ||
    trade.fees > 1e15
  )
    throw new Error("Vérifiez la quantité, le prix unitaire et les frais.");
}

function revalue(journal: PortfolioJournal) {
  return { ...journal, quantities: valueJournal(journal).quantities };
}

export function changeTrade(
  current: PortfolioJournal,
  trade: Trade,
  original?: Trade,
) {
  validateTrade(trade);
  if (original) {
    const existing = current.trades.find((entry) => entry.id === original.id);
    if (!existing || JSON.stringify(existing) !== JSON.stringify(original))
      throw new Error(
        "Cette opération a changé. Ouvrez-la de nouveau pour la modifier.",
      );
    if (trade.assetId !== existing.assetId || trade.side !== existing.side)
      throw new Error("L’actif et le type de l’opération sont fixes.");
    const trades = current.trades.map((entry) =>
      entry.id === original.id
        ? {
            ...trade,
            sequence: existing.sequence,
            reference: existing.reference,
            importedKey: existing.importedKey,
          }
        : entry,
    );
    return revalue({ ...current, trades });
  }
  const sequence = nextSequence(current);
  return revalue({
    ...current,
    trades: [{ ...trade, sequence }, ...current.trades],
  });
}

export function adjustQuantity(
  current: PortfolioJournal,
  assetId: string,
  quantity: number,
) {
  const change = addQuantity(quantity, -(current.quantities[assetId] ?? 0));
  if (!change) return current;
  if (
    current.account?.opening ||
    current.costCorrections?.some((entry) => entry.assetId === assetId) ||
    current.trades.some((trade) => trade.assetId === assetId)
  ) {
    const sequence = nextSequence(current);
    const day = today();
    const last = current.adjustments.at(-1);
    if (
      last?.assetId === assetId &&
      last.date === day &&
      last.sequence === sequence - 1
    ) {
      const combined = addQuantity(last.delta, change);
      return revalue({
        ...current,
        adjustments: [
          ...current.adjustments.slice(0, -1),
          ...(combined ? [{ ...last, delta: combined }] : []),
        ],
      });
    }
    return revalue({
      ...current,
      adjustments: [
        ...current.adjustments,
        {
          assetId,
          date: day,
          sequence,
          delta: change,
        },
      ],
    });
  }
  return revalue({
    ...current,
    opening: { ...current.opening, [assetId]: quantity },
  });
}
