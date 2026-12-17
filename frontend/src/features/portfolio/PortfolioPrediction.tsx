import { useEffect, useState } from "react";
import { post } from "../../lib/api";
import { percent } from "../../lib/format";
import type {
  predictPortfolio,
  HoldingSeries,
} from "../prediction/portfolioModel";
import { PredictionChart } from "../prediction/PredictionChart";
import { money } from "../../lib/currency";

type Insufficient = {
  status: "insufficient";
  message: string;
  excluded: { id: string; name: string; reason: string }[];
};
type Response =
  | { status: "pending" }
  | Insufficient
  | { status: "ready"; series: HoldingSeries[] };

type Projection = ReturnType<typeof predictPortfolio>;
type Result =
  | { status: "pending" | "computing" }
  | Insufficient
  | { status: "ready"; model: Projection }
  | { status: "error"; message: string };
const projectionCache = new Map<string, Projection>();

export function PortfolioPrediction({
  holdings,
  dataRevision,
  active = true,
}: {
  holdings: string;
  dataRevision: string;
  active?: boolean;
}) {
  const [result, setResult] = useState<Result>({ status: "pending" });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const positions = JSON.parse(holdings) as unknown[];
    if (!positions.length) {
      setResult({
        status: "insufficient",
        message:
          "Renseignez vos quantités dans Positions pour afficher la prédiction.",
        excluded: [],
      });
      return;
    }
    const key = holdings + ":" + dataRevision;
    const cached = projectionCache.get(key);
    if (cached && revision === 0) {
      setResult({ status: "ready", model: cached });
      return;
    }
    let worker: Worker | undefined;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    setResult({ status: "pending" });
    async function load() {
      try {
        const data = await post<Response>(
          "/portfolio/prediction",
          { holdings: positions },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (data.status === "pending") {
          if (++attempts >= 60)
            throw new Error(
              "L’import des historiques prend plus de temps que prévu. Réessayez dans un instant.",
            );
          timer = setTimeout(load, 2000);
          return;
        }
        if (data.status === "insufficient") {
          setResult(data);
          return;
        }
        setResult({ status: "computing" });
        const task = new Worker(
          new URL("../prediction/portfolioWorker.ts", import.meta.url),
          { type: "module" },
        );
        worker = task;
        task.onmessage = (
          event: MessageEvent<{ model?: Projection; error?: string }>,
        ) => {
          task.terminate();
          if (controller.signal.aborted) return;
          const { model, error } = event.data;
          if (model) {
            projectionCache.set(key, model);
            if (projectionCache.size > 4)
              projectionCache.delete(projectionCache.keys().next().value!);
            setResult({ status: "ready", model });
          } else {
            setResult({
              status: "error",
              message: error ?? "La projection a échoué.",
            });
          }
        };
        task.onerror = () => {
          task.terminate();
          if (!controller.signal.aborted)
            setResult({
              status: "error",
              message: "Le calcul de la projection a échoué. Réessayez.",
            });
        };
        task.postMessage(data.series);
      } catch (e) {
        if (!controller.signal.aborted)
          setResult({ status: "error", message: (e as Error).message });
      }
    }
    void load();
    return () => {
      controller.abort();
      worker?.terminate();
      clearTimeout(timer);
    };
  }, [holdings, dataRevision, revision]);
  return (
    <section
      hidden={!active}
      className="portfolio-content"
      aria-label="Projection du portefeuille"
    >
      {result.status === "error" ? (
        <p className="error" role="alert">
          {result.message}{" "}
          <button
            className="secondary-button"
            onClick={() => setRevision((v) => v + 1)}
          >
            Réessayer
          </button>
        </p>
      ) : result.status === "pending" ? (
        <p role="status">
          Préparation de l’historique du portefeuille en euros…
        </p>
      ) : result.status === "insufficient" ? (
        <>
          <p role="status">{result.message}</p>
          {result.excluded.map((p) => (
            <p key={p.id} className="fine-print">
              {p.name} : {p.reason}
            </p>
          ))}
        </>
      ) : result.status === "computing" ? (
        <p role="status">Calcul de la projection…</p>
      ) : result.status === "ready" && active ? (
        <JointProjection model={result.model} />
      ) : null}
    </section>
  );
}

function JointProjection({ model }: { model: Projection }) {
  const { history, forecast, short } = model;
  const terminal = forecast.at(-1)!;
  return (
    <section
      className="analysis-panel prediction-panel"
      aria-label="Prédiction du portefeuille"
    >
      <PredictionChart history={history} forecast={forecast} unit="EUR" />
      <div className="reversion-summary">
        <div>
          <span>Valeur de départ</span>
          <strong>{money(history.at(-1)!.value)}</strong>
        </div>
        <div>
          <span>Médiane à 6 mois · P50</span>
          <strong>{money(terminal.p50)}</strong>
          <small>
            {percent(terminal.p50 / history.at(-1)!.value - 1, true)}
          </small>
        </div>
        <div>
          <span>Zone centrale à 50 % à l’échéance</span>
          <strong>
            {money(terminal.p25)} – {money(terminal.p75)}
          </strong>
        </div>
        <div>
          <span>Zone centrale à 90 % à l’échéance</span>
          <strong>
            {money(terminal.p05)} – {money(terminal.p95)}
          </strong>
        </div>
      </div>
      {short.length > 0 && (
        <p role="status">
          Historique trop court pour GARCH : {short.join(", ")}. Modèle
          provisoire sans tendance, volatilité historique disponible ; une seule
          cotation ne permet pas d’estimer le risque.
        </p>
      )}
    </section>
  );
}
