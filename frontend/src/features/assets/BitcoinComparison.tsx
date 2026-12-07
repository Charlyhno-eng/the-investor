import { useEffect, useState } from "react";
import { HistoryChart } from "../../components/HistoryChart";
import { api } from "../../lib/api";
import { changeTone, percent } from "../../lib/format";
import type { Asset, Point } from "../../lib/types";

export function BitcoinComparison({ asset }: { asset: Asset }) {
  const [years, setYears] = useState(1);
  const [retry, setRetry] = useState(0);
  const request = `/assets/${encodeURIComponent(asset.id)}/bitcoin?years=${years}`;
  const [response, setResponse] = useState<{
    request: string;
    retry: number;
    points?: Point[];
    error?: string;
  }>();
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    async function load() {
      try {
        const data = await api<
          { status: "pending" } | { status: "ready"; points: Point[] }
        >(request, { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (data.status === "ready")
          setResponse({ request, retry, points: data.points });
        else if (++attempts < 30) timer = setTimeout(load, 2000);
        else
          throw new Error(
            "L’historique Bitcoin est encore en cours d’importation.",
          );
      } catch (error) {
        if (!controller.signal.aborted)
          setResponse({ request, retry, error: (error as Error).message });
      }
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [request, retry]);
  const current =
    response?.request === request && response.retry === retry
      ? response
      : undefined;
  const points = current?.points ?? [];
  const last = points.at(-1);
  const change = last ? last.value / 100 - 1 : 0;
  return (
    <section
      className="chart-panel bitcoin-comparison"
      aria-labelledby="bitcoin-comparison-title"
    >
      <div className="portfolio-section-heading">
        <div>
          <h2 id="bitcoin-comparison-title">{asset.name} / BTC</h2>
          {points.length > 1 && (
            <strong className={changeTone(change * 100)}>
              {percent(change, true)} face au Bitcoin
            </strong>
          )}
        </div>
        <div
          className="period-control"
          role="group"
          aria-label="Période de comparaison"
        >
          {[1, 3, 5].map((period) => (
            <button
              type="button"
              className="secondary-button"
              key={period}
              aria-pressed={period === years}
              onClick={() => setYears(period)}
            >
              {period} {period === 1 ? "an" : "ans"}
            </button>
          ))}
        </div>
      </div>
      {points.length > 1 ? (
        <>
          <HistoryChart
            points={points}
            referenceLevel={100}
            accessibleLabel="Performance relative au Bitcoin, base 100"
          />
          <p className="fine-print">
            Au-dessus de 100, l’actif surperforme le Bitcoin sur la période.
          </p>
        </>
      ) : (
        <div className="chart-placeholder">
          {current?.error ? (
            <span role="alert">
              {current.error}{" "}
              <button
                type="button"
                className="secondary-button"
                onClick={() => setRetry((v) => v + 1)}
              >
                Réessayer
              </button>
            </span>
          ) : !current ? (
            <span role="status">Chargement des cours…</span>
          ) : (
            "Historique commun insuffisant sur cette période."
          )}
        </div>
      )}
    </section>
  );
}
