import { saveSetting } from "../../lib/profile";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";

import { post } from "../../lib/api";
import { money } from "../../lib/currency";
import {
  historyOpeningKey,
  openingLine,
  positionsHistory,
  readHistoryOpening,
  type ClosingMarks,
} from "./accountHistory";
import { today, type PortfolioJournal } from "./portfolioJournal";

const HistoryChart = lazy(() =>
  import("../../components/HistoryChart").then(({ HistoryChart }) => ({
    default: HistoryChart,
  })),
);
type HistoryResponse =
  | { status: "pending" }
  | {
      status: "ready";
      histories: ClosingMarks;
      unavailable: string[];
    };
function useClosingMarks(request: string | undefined, revision: string) {
  const [response, setResponse] = useState<{
    request: string;
    revision: string;
    data?: Extract<HistoryResponse, { status: "ready" }>;
    error?: string;
  }>();
  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    const key = request;
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    async function load() {
      try {
        const data = await post<HistoryResponse>(
          "/portfolio/account-history",
          JSON.parse(key),
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (data.status === "ready")
          setResponse({ request: key, revision, data });
        else if (++attempts < 30) timer = setTimeout(load, 2000);
        else
          setResponse({
            request: key,
            revision,
            error: "Les cours sont encore en cours d’importation.",
          });
      } catch (error) {
        if (!controller.signal.aborted)
          setResponse({
            request: key,
            revision,
            error: (error as Error).message,
          });
      }
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [request, revision]);

  return response?.request === request && response?.revision === revision
    ? response
    : undefined;
}

const periods = [
  { label: "7 jours", months: 0 },
  { label: "1 mois", months: 1 },
  { label: "6 mois", months: 6 },
  { label: "1 an", months: 12 },
  { label: "3 ans", months: 36 },
  { label: "5 ans", months: 60 },
];

function periodStart(day: string, months: number) {
  const cutoff = new Date(day);
  if (months === 0) {
    cutoff.setUTCDate(cutoff.getUTCDate() - 7);
  } else {
    // Clamp to the last day of the target month, including leap years.
    const date = cutoff.getUTCDate();
    cutoff.setUTCMonth(cutoff.getUTCMonth() - months + 1, 0);
    cutoff.setUTCDate(Math.min(date, cutoff.getUTCDate()));
  }
  return cutoff.toISOString().slice(0, 10);
}

export function PositionsHistory({
  journal,
  revision,
  value,
  openingValue,
}: {
  journal: PortfolioJournal;
  revision: string;
  value?: number;
  openingValue?: number;
}) {
  const [period, setPeriod] = useState(periods[0]);
  const [retry, setRetry] = useState(0);
  const [opening, setOpening] = useState(readHistoryOpening);
  const day = today();
  useEffect(() => {
    if (opening || openingValue === undefined || !Number.isFinite(openingValue))
      return;
    const initial = readHistoryOpening() ?? { date: day, value: openingValue };
    try {
      saveSetting(historyOpeningKey, JSON.stringify(initial));
    } catch {
      // The starting value is still available while this chart is mounted.
    }
    setOpening(initial);
  }, [day, opening, openingValue]);
  const start = periodStart(day, period.months);
  const ids = [
    ...new Set([
      ...Object.keys(journal.opening).filter((id) => journal.opening[id] > 0),
      ...journal.trades.map(({ assetId }) => assetId),
      ...journal.adjustments.map(({ assetId }) => assetId),
    ]),
  ].sort();
  const followingDay = opening
    ? new Date(Date.parse(opening.date) + 86400_000).toISOString().slice(0, 10)
    : undefined;
  const marksStart =
    followingDay && followingDay > start ? followingDay : start;
  const request =
    opening && ids.length && marksStart <= day
      ? JSON.stringify({ asset_ids: ids, start: marksStart })
      : undefined;
  const response = useClosingMarks(request, `${revision}:${retry}`);
  const history = useMemo(() => {
    if (!opening) return undefined;
    const flat = openingLine(opening, start, day);
    if (!response?.data) {
      if (!ids.length && day > opening.date) flat.push({ time: day, value: 0 });
      return { points: flat, gaps: [] };
    }
    const actual = positionsHistory(
      journal,
      response.data.histories,
      marksStart,
      day,
      response.data.unavailable,
    );
    return { points: [...flat, ...actual.points], gaps: actual.gaps };
  }, [journal, response, opening, start, marksStart, day, ids.length]);
  const canPlot = history && history.points.length > 1;

  return (
    <section
      className="portfolio-content positions-history"
      aria-labelledby="positions-history-title"
    >
      <div className="portfolio-section-heading">
        <div>
          <h2 id="positions-history-title">Valeur des titres</h2>
          {value !== undefined && <strong>{money(value)}</strong>}
        </div>
        <div
          className="period-control"
          role="group"
          aria-label="Période de valorisation"
        >
          {periods.map((option) => (
            <button
              type="button"
              className="secondary-button"
              key={option.label}
              aria-pressed={period === option}
              onClick={() => setPeriod(option)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      {response?.error && (
        <div
          role="alert"
          className={canPlot ? "history-coverage" : "chart-placeholder"}
        >
          {response.error}{" "}
          <button
            type="button"
            className="secondary-button"
            onClick={() => setRetry((v) => v + 1)}
          >
            Réessayer
          </button>
        </div>
      )}
      {response?.data?.unavailable?.length ? (
        <small className="history-coverage">
          Courbe limitée aux positions disposant d’un cours.
        </small>
      ) : null}
      {canPlot ? (
        <Suspense
          fallback={<div className="chart-placeholder" aria-busy="true" />}
        >
          <HistoryChart
            currency="EUR"
            points={history.points}
            gaps={history.gaps}
            accessibleLabel="Évolution de la valeur des titres en euros"
          />
        </Suspense>
      ) : !response?.error ? (
        <div className="chart-placeholder">
          {(!opening || request) && !response ? (
            <span role="status">Chargement des cours…</span>
          ) : (
            "Historique insuffisant sur cette période."
          )}
        </div>
      ) : null}
    </section>
  );
}
