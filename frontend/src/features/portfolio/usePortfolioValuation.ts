import { useEffect, useMemo, useState } from "react";
import { post } from "../../lib/api";
import type { Asset } from "../../lib/types";
import type { Quantities } from "./quantities";
import type { PortfolioResult } from "./types";

type LiveQuote = {
  id: string;
  price: number;
  time: string;
  market_date: string;
  fx_date: string | null;
};

function useLiveQuotes(assetIds: string) {
  const [quotes, setQuotes] = useState<LiveQuote[]>([]);
  useEffect(() => {
    if (assetIds === "[]") return;
    const controller = new AbortController();
    let pending = false;
    async function refresh() {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const response = await post<{ quotes: LiveQuote[] }>(
          "/portfolio/live-quotes",
          { asset_ids: JSON.parse(assetIds) },
          controller.signal,
        );
        if (!controller.signal.aborted)
          setQuotes((current) =>
            JSON.stringify(current) === JSON.stringify(response.quotes)
              ? current
              : response.quotes,
          );
      } catch {
        // Keep the previous quote and fall back to the available daily close.
      } finally {
        pending = false;
      }
    }
    void refresh();
    const timer = setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [assetIds]);
  return quotes;
}

export function usePortfolioValuation(
  held: Asset[],
  quantities: Quantities,
  result: PortfolioResult | null,
) {
  const positions = useMemo(
    () => held.filter((asset) => (quantities[asset.id] ?? 0) > 0),
    [held, quantities],
  );
  const quoteIds = positions
    .filter(
      (asset) =>
        asset.source === "yahoo" &&
        asset.id.startsWith("yf-") &&
        ["stock", "etf", "crypto"].includes(asset.category),
    )
    .map(({ id }) => id);
  const quotes = useLiveQuotes(JSON.stringify(quoteIds));
  const closes = result?.positions;
  const valuation = useMemo(() => {
    const quoteById = new Map(quotes.map((quote) => [quote.id, quote]));
    const closeById = new Map(closes?.map((close) => [close.id, close]));
    const marks = positions.map((asset) => {
      const close = closeById.get(asset.id);
      const quote = quoteById.get(asset.id);
      const intraday =
        quote && (!close || quote.market_date >= close.date)
          ? quote
          : undefined;
      const price = intraday?.price ?? close?.price;
      const quantity = quantities[asset.id];
      const value = price === undefined ? undefined : price * quantity;
      return {
        asset,
        quantity,
        price,
        intraday,
        close,
        value: Number.isFinite(value) ? value : undefined,
      };
    });
    const unpriced = marks.filter(({ value }) => value === undefined).length;
    const total = marks.reduce((sum, { value }) => sum + (value ?? 0), 0);
    const displayPositions = marks.flatMap(
      ({ asset, quantity, price, value, intraday, close }) => {
        const date = intraday?.market_date ?? close?.date;
        if (!date || value === undefined || price === undefined) return [];
        return [
          {
            id: asset.id,
            name: asset.name,
            quantity,
            value,
            price,
            date,
            fx_date: intraday ? intraday.fx_date : (close?.fx_date ?? null),
            weight: total ? value / total : 0,
          },
        ];
      },
    );
    return { total, unpriced, displayPositions };
  }, [positions, quantities, quotes, closes]);
  return { positions, ...valuation };
}
