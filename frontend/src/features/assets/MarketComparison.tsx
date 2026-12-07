import { useEffect, useState } from "react";
import { HistoryChart } from "../../components/HistoryChart";
import { api } from "../../lib/api";
import { changeTone, percent } from "../../lib/format";
import type { ComparisonEquity, Asset } from "../../lib/types";
import { useLoadingIndicator } from "../../lib/useLoadingIndicator";
import { PerformanceMetrics } from "../portfolio/PerformanceMetrics";
import type { PerformanceResult } from "../portfolio/performanceTypes";

type Comparison = {
  metrics: PerformanceResult["metrics"];
  annualization: number;
  status: "ready";
  equity: ComparisonEquity;
  asset_return: number;
  index_return: number;
};
const marketLabels = {
  strategy: "Actif",
  benchmark: "S&P 500 · dividendes réinvestis",
  accessible: "Performance de l’actif et du S&P 500, base 100 en dollars",
};
const euroLabels = {
  strategy: "Devise",
  benchmark: "Euro",
  accessible: "Évolution de la devise et de l’euro, base 100 en dollars",
};
export function MarketComparison({
  asset,
  start,
  end,
}: {
  asset: Asset;
  start?: string;
  end: string;
}) {
  const isCurrency = asset.category === "currency";
  const labels = isCurrency ? euroLabels : marketLabels;
  const heading = isCurrency
    ? "Comparaison à l’euro"
    : "Comparaison au S&P 500";
  const [result, setResult] = useState<Comparison | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const showLoading = useLoadingIndicator(!result && !error);
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    setResult(null);
    setError("");
    async function load() {
      try {
        const query = new URLSearchParams({ end, reinvest: "true" });
        if (start) query.set("start", start);
        const response = await api<Comparison | { status: "pending" }>(
          `/assets/${encodeURIComponent(asset.id)}/comparison?${query}`,
          { signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        if (response.status === "pending") {
          if (++attempts >= 60)
            throw new Error(
              "L’import de la référence prend plus de temps que prévu. Réessayez dans un instant.",
            );
          timer = setTimeout(load, 2000);
        } else setResult(response);
      } catch (e) {
        if (!controller.signal.aborted) setError((e as Error).message);
      }
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [asset.data_revision, asset.id, asset.last_value, start, end, revision]);
  return (
    <section className="market-comparison" aria-label={heading}>
      {error ? (
        <div className="chart-placeholder error" role="alert">
          {error}
          <button
            className="secondary-button"
            onClick={() => setRevision((v) => v + 1)}
          >
            Réessayer
          </button>
        </div>
      ) : !result ? (
        <div
          className="chart-placeholder"
          role={showLoading ? "status" : undefined}
        >
          {showLoading && (
            <>
              <span className="spinner" />
              Chargement de la comparaison…
            </>
          )}
        </div>
      ) : (
        <>
          <div className="market-comparison-summary">
            <span>
              <i className="strategy-dot" />
              {asset.name}
              <strong
                className={changeTone(
                  result.asset_return == null
                    ? null
                    : result.asset_return * 100,
                )}
              >
                {percent(result.asset_return, true)}
              </strong>
            </span>
            <span>
              <i className="market-dot" />
              {labels.benchmark}
              <strong
                className={changeTone(
                  result.index_return == null
                    ? null
                    : result.index_return * 100,
                )}
              >
                {percent(result.index_return, true)}
              </strong>
            </span>
          </div>
          <HistoryChart comparison={result.equity} comparisonLabels={labels} />
          <PerformanceMetrics
            result={result}
            assetName={asset.name}
            euroBenchmark={isCurrency}
          />
        </>
      )}
    </section>
  );
}
