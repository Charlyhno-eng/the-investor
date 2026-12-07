import { useEffect, useState } from "react";
import { readQuantities } from "./quantities";
import {
  adjustQuantity,
  changeTrade,
  migrateJournal,
  correctAverageCost,
  type PortfolioJournal,
  type Trade,
} from "./portfolioJournal";

const storageKey = "investor-portfolio-journal";

function readJournal(): PortfolioJournal {
  const saved = localStorage.getItem(storageKey);
  return migrateJournal(
    saved ? JSON.parse(saved) : { quantities: readQuantities(), trades: [] },
  );
}

function initialJournal() {
  try {
    return readJournal();
  } catch {
    return migrateJournal({ quantities: readQuantities(), trades: [] });
  }
}

export function usePortfolioJournal() {
  const [journal, setJournal] = useState(initialJournal);
  const [quantityError, setQuantityError] = useState("");
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (
        event.key === storageKey ||
        event.key === "investor-quantities" ||
        event.key === null
      )
        setJournal(initialJournal());
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  async function save(change: (current: PortfolioJournal) => PortfolioJournal) {
    const write = () => {
      const current = readJournal();
      const next = change(current);
      try {
        if (
          next.account ||
          next.trades.length ||
          next.costCorrections?.length ||
          next.adjustments.length ||
          Object.keys(next.openingPrices).length ||
          localStorage.getItem(storageKey)
        )
          localStorage.setItem(storageKey, JSON.stringify(next));
        else
          localStorage.setItem(
            "investor-quantities",
            JSON.stringify(next.quantities),
          );
      } catch {
        throw new Error(
          "L’enregistrement local a échoué. Les quantités sont inchangées.",
        );
      }
      setJournal(next);
    };
    if (navigator.locks) await navigator.locks.request(storageKey, write);
    else write();
  }

  function updateQuantity(id: string, quantity: number) {
    void save((current) => adjustQuantity(current, id, quantity)).then(
      () => setQuantityError(""),
      (error: Error) => setQuantityError(error.message),
    );
  }

  function recordTrade(trade: Trade, original?: Trade) {
    return save((current) => changeTrade(current, trade, original));
  }

  function recordAverageCost(id: string, quantity: number, price: number) {
    return save((current) => correctAverageCost(current, id, quantity, price));
  }

  return {
    journal,
    quantityError,
    updateQuantity,
    recordTrade,
    recordAverageCost,
  };
}
