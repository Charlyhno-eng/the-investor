import { useState, useEffect } from "react";
import { post } from "../../lib/api";
import type { ClosingMarks } from "./accountHistory";
import type { Breakdown } from "./attribution";
type HistoryResponse =
  | { status: "pending" }
  | {
      status: "ready";
      histories: ClosingMarks;
      breakdown?: Breakdown;
      unavailable: string[];
    };
export function useClosingMarks(request: string | undefined, revision: string) {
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

export const periods = [
  { label: "7 jours", months: 0 },
  { label: "1 mois", months: 1 },
  { label: "6 mois", months: 6 },
  { label: "1 an", months: 12 },
  { label: "3 ans", months: 36 },
  { label: "5 ans", months: 60 },
];

export function periodStart(day: string, months: number) {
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
