import { Sp500Simulation } from "./Sp500Simulation";
import { StrategyLegend } from "./StrategyLegend";
import { ValidationMetrics } from "./ValidationPanel";
import { useEffect, useMemo, useState } from "react";
import { HistoryChart } from "../../components/HistoryChart";
import { TabList, TabPanel } from "../../components/Tabs";
import { date, number, percent } from "../../lib/format";
import { post } from "../../lib/api";
import "./lari.css";

type Metrics = Record<string, number | null> & { total: number };
type Report = {
  completed_quarters: number;
  source_end: string;
  days: string[];
  strategy: Metrics;
  benchmark: Metrics;
  equity: number[];
  reference: number[];
  symbols: string[];
  names?: Record<string, string>;
  weights: number[];
  cash: number;
  scores?: (number | null)[];
  next_weights?: number[];
  reviews: {
    triggers?: string[];
    signal: string;
    execution: string | null;
    weights: number[];
    fee: number;
  }[];
};
type Props = { title: string; annual: boolean; us: boolean };
const cacNames: Record<string, string> = {
  AC: "Accor",
  AI: "Air Liquide",
  AIR: "Airbus",
  MT: "ArcelorMittal",
  CS: "Axa",
  BNP: "BNP Paribas",
  EN: "Bouygues",
  BVI: "Bureau Veritas",
  CAP: "Capgemini",
  CA: "Carrefour",
  ACA: "Crédit Agricole",
  BN: "Danone",
  DSY: "Dassault Systèmes",
  FGR: "Eiffage",
  ENGI: "Engie",
  EL: "EssilorLuxottica",
  ERF: "Eurofins Scientific",
  ENX: "Euronext",
  RMS: "Hermès International",
  KER: "Kering",
  LR: "Legrand",
  OR: "L'Oréal",
  MC: "LVMH",
  ML: "Michelin",
  ORA: "Orange",
  RI: "Pernod Ricard",
  PUB: "Publicis Groupe",
  RNO: "Renault",
  SAF: "Safran",
  SGO: "Saint-Gobain",
  SAN: "Sanofi",
  SU: "Schneider Electric",
  GLE: "Société Générale",
  STLAP: "Stellantis",
  STMPA: "STMicroelectronics",
  HO: "Thales",
  TTE: "TotalEnergies",
  URW: "Unibail-Rodamco-Westfield",
  VIE: "Veolia",
  DG: "Vinci",
  EDEN: "Edenred",
  TEP: "Teleperformance",
  WLN: "Worldline",
  VIV: "Vivendi",
  ALO: "Alstom",
  EUR: "Solde en euros",
};
const lariAssets = [
  "Lari géorgien",
  "Air Liquide",
  "Schneider Electric",
  "ASML",
  "Safran",
  "Thales",
  "TotalEnergies",
  "Solde en euros",
];
const colors = [
  "#81b5f6",
  "#7cd4bd",
  "#a598e1",
  "#e4bc73",
  "#e58e78",
  "#69cadc",
  "#828b98",
  "#b4bbc5",
];
const horizons = ["1", "3", "5", "10"].map((n) => [
  n,
  n === "1" ? "1 an" : n + " ans",
]);
const euros = (v: number) => number(v) + " €";
const targetCash = (w: number[]) =>
  Math.max(0, 1 - w.reduce((a, b) => a + b, 0));

export function LariWorkspace(props: Props) {
  const [tab, setTab] = useState("history");
  return (
    <section className="portfolio-panel strategy-built-in-workspace">
      <TabList
        id="lari"
        value={tab}
        onChange={setTab}
        label={props.title}
        tabs={[
          ["history", "Validation historique", "regression"],
          ["random", "Simulation aléatoire", "prediction"],
        ]}
      />
      {["history", "random"].map((t) => (
        <TabPanel key={t} id="lari" value={t} hidden={tab !== t}>
          {t === "history" ? (
            <BasketHistory {...props} />
          ) : (
            <Sp500Simulation
              basket={
                props.us ? "sp500-rotation" : props.annual ? "cac40" : "lari"
              }
              title={props.title}
            />
          )}
        </TabPanel>
      ))}
    </section>
  );
}

function BasketHistory({ title, annual, us }: Props) {
  const [period, setPeriod] = useState("5");
  const [capital, setCapital] = useState("10000");
  const [fee, setFee] = useState("0.5");
  const [whole, setWhole] = useState(!annual);
  const [retry, setRetry] = useState(0);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const valid =
    +capital >= 1 && +capital <= 1e12 && fee !== "" && +fee >= 0 && +fee <= 10;
  useEffect(() => {
    const controller = new AbortController();
    if (!valid) return;
    const timer = setTimeout(() => {
      post<Report>(
        us
          ? "/portfolio/sp500-rotation"
          : annual
            ? "/portfolio/cac40"
            : "/portfolio/lari",
        {
          period,
          capital: +capital,
          fee: +fee / 100,
          whole_shares: whole,
        },
        controller.signal,
      )
        .then((result) => {
          if (!controller.signal.aborted) setReport(result);
        })
        .catch((err: Error) => {
          if (!controller.signal.aborted) setError(err.message);
        });
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [period, capital, fee, annual, us, whole, valid, retry]);
  function clear() {
    setError("");
    setReport(null);
  }
  return (
    <section
      aria-label="Validation historique"
      className="portfolio-content portfolio-validation portfolio-validation-standalone lari"
    >
      <div className="portfolio-section-heading">
        <div>
          <h1>{title}</h1>
          <p className="lari-summary">
            {us
              ? "20 meilleures performances · 5 % par titre · 20 % maximum par secteur"
              : annual
                ? "10 plus gros poids estimés du CAC 40 · 10 % par action"
                : "GEL · 6 actions de 6,25 à 17,5 %"}
          </p>
        </div>
      </div>
      <div className="validation-controls">
        <label>
          Période de validation
          <select
            value={period}
            onChange={(e) => {
              clear();
              setPeriod(e.target.value);
            }}
          >
            {horizons
              .filter(([k]) => !annual || k !== "10")
              .map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
          </select>
        </label>
        <label>
          Capital initial (€)
          <input
            type="number"
            min="1"
            max="1000000000000"
            value={capital}
            onChange={(e) => {
              clear();
              setCapital(e.target.value);
            }}
          />
        </label>
        <label>
          Frais par achat/vente (%)
          <input
            type="number"
            min="0"
            max="10"
            step=".01"
            value={fee}
            onChange={(e) => {
              clear();
              setFee(e.target.value);
            }}
          />
        </label>
        <label className="validation-whole-shares">
          <input
            type="checkbox"
            checked={whole}
            onChange={(e) => {
              clear();
              setWhole(e.target.checked);
            }}
          />{" "}
          Titres entiers
        </label>
        <button
          className="secondary-button"
          disabled={!valid}
          onClick={() => {
            clear();
            setRetry((v) => v + 1);
          }}
        >
          Recalculer
        </button>
      </div>
      {!valid ? (
        <p role="alert">
          Indiquez un capital de 1 à 1 000 milliards d’euros et des frais de 0 à
          10 %.
        </p>
      ) : error ? (
        <p role="alert" className="error">
          {error}{" "}
          <button
            className="secondary-button"
            onClick={() => {
              clear();
              setRetry((v) => v + 1);
            }}
          >
            Réessayer
          </button>
        </p>
      ) : (
        !report && (
          <p role="status">Calcul des allocations et des performances…</p>
        )
      )}
      {report && (
        <Results
          annual={annual}
          us={us}
          report={report}
          title={title}
          capital={+capital}
        />
      )}
    </section>
  );
}

function Results({
  report: r,
  annual,
  us,
  title,
  capital,
}: Props & { report: Report; capital: number }) {
  const benchmark = annual && !us ? "CAC 40" : "S&P 500 · EUR";
  const lines = useMemo(
    () =>
      (
        [
          {
            key: "benchmark",
            title: benchmark,
            color: "#739de8",
            values: r.reference,
          },
          { key: "strategy", title, color: "#d5aa73", values: r.equity },
        ] as const
      ).map(({ key, title, color, values }) => ({
        key,
        title,
        color,
        points: r.days.map((time, i) => ({ time, value: values[i] })),
      })),
    [r, title, benchmark],
  );
  const difference = (100 * (r.strategy.total - r.benchmark.total)) / capital;
  const end = r.days[r.days.length - 1];
  const last = r.reviews[r.reviews.length - 1];
  const weights = [...r.weights, r.cash / r.strategy.total];
  const targets = [...last.weights, targetCash(last.weights)];
  const labels = us
    ? ({ ...r.names, EUR: "Solde en euros" } as Record<string, string>)
    : cacNames;
  const ids = [...r.symbols, "EUR"];
  const visible = ids
    .map((_, i) => i)
    .filter((i) => !annual || targets[i] > 0 || i === ids.length - 1);
  return (
    <>
      <p className="season-caption">
        {date(r.days[0])} — {date(end)} ·{" "}
        {us
          ? "S&P 500 hors dividendes · EUR"
          : annual
            ? "CAC 40 hors dividendes"
            : "S&P 500 dividendes réinvestis · EUR"}
        <strong className={difference >= 0 ? "positive" : "negative"}>
          {" "}
          · Écart {number(difference, 2, true)} pts
        </strong>
      </p>
      {r.completed_quarters < 4 && (
        <p className="validation-bias">
          Moins de quatre trimestres complets. Les chiffres annualisés sont à
          interpréter avec prudence.
        </p>
      )}
      <StrategyLegend lines={lines} capital={capital} />
      <HistoryChart
        lines={lines}
        accessibleLabel={
          us
            ? "Top 20 et S&P 500, base 100"
            : annual
              ? "Top 10 et CAC 40, base 100"
              : "Panier en laris et S&P 500, base 100"
        }
      />
      <ValidationMetrics
        ready={{
          completed_quarters: r.completed_quarters,
          benchmark_name: benchmark,
          metrics: { benchmark: r.benchmark, strategy: r.strategy },
        }}
        displayedSeries={lines}
        accessibleLabel={
          annual && !us ? "Comparaison au CAC 40" : "Comparaison au S&P 500"
        }
      />
      <div className="season-allocation">
        <h2>Répartition au {date(end)}</h2>
        <p className="season-caption">
          Cibles du {date(last.signal)} · Valeurs en euros
        </p>
        {r.next_weights?.some((w, i) => w !== targets[i]) && (
          <p className="validation-bias">
            À la prochaine clôture commune, nouvelles cibles pour{" "}
            {r.next_weights
              .map((w, i) =>
                w !== targets[i]
                  ? lariAssets[i] + " (" + percent(w) + ")"
                  : null,
              )
              .filter(Boolean)
              .join(", ")}
            .
          </p>
        )}
        <div className="season-strip" aria-hidden="true">
          {visible.map((i) => (
            <i
              key={i}
              style={{
                width: percentWidth(weights[i]),
                background: colors[i % colors.length],
              }}
            />
          ))}
        </div>
        <div className="season-row season-caption">
          <span>Actif</span>
          <span>Cible</span>
          <span>Poids final</span>
          <span>Valeur</span>
        </div>
        {visible.map((i) => (
          <div className="season-row" key={i}>
            <span>
              <b style={{ color: colors[i % colors.length] }}>{ids[i]}</b>{" "}
              {annual ? labels[ids[i]] : lariAssets[i]}
              {!annual && i > 0 && i < 7 && (
                <small className="lari-score">
                  {r.scores?.[i - 1] != null
                    ? number(r.scores[i - 1]!, 2, true) + " σ"
                    : "Score indisponible"}
                  {targets[i] === 0.0625 && " · Cible réduite"}
                  {targets[i] > 0.125 && " · Renforcée"}
                </small>
              )}
            </span>
            <span>{percent(targets[i])}</span>
            <span>{percent(weights[i])}</span>
            <span>{euros(weights[i] * r.strategy.total)}</span>
          </div>
        ))}
      </div>
      <details className="validation-details">
        <summary>
          {annual ? "Classements annuels" : "Règles et révisions"} ·{" "}
          {euros(
            r.strategy.cost_eur ?? r.reviews.reduce((a, t) => a + t.fee, 0),
          )}{" "}
          de frais
        </summary>
        <p>
          {us
            ? "Chaque janvier, les 20 plus fortes hausses de l’année précédente sont équipondérées à la première clôture, avec quatre titres maximum par secteur. Composition et secteurs issus de l’ETF IVV. Cours hors dividendes, valorisés en euros."
            : annual
              ? "Poids estimés chaque fin décembre sur les 105 dernières séances. Les dix premiers titres sont équipondérés à la première clôture de janvier. Dividendes exclus des deux côtés. Les titres entiers peuvent laisser du capital en euros."
              : "Tendance sur 36 mois. Sous −1,5 σ, cible de 17,5 % jusqu’au dépassement de +1 σ. À +2 σ, cible de 6,25 % jusqu’au retour à 0 σ. Sinon 12,5 %. Changement de palier ou dépassement du plafond traité à la clôture suivante, sans levier. Dividendes et reliquats en GEL sans intérêts."}
        </p>
        {annual ? (
          r.reviews
            .slice()
            .reverse()
            .map((t) => (
              <div className="cac-ranking" key={t.signal}>
                <strong>
                  {date(t.signal)} → {date(t.execution!)} · {euros(t.fee)}
                </strong>
                <ol>
                  {t.triggers?.map((item) => (
                    <li key={item}>
                      {item
                        .replace(".", ",")
                        .replace(/^\S+/, (symbol) => labels[symbol] ?? symbol)}
                    </li>
                  ))}
                </ol>
              </div>
            ))
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Signal</th>
                  <th>Exécution</th>
                  <th>Déclencheur</th>
                  {visible.map((i) => (
                    <th key={i}>{ids[i]}</th>
                  ))}
                  <th>Frais</th>
                </tr>
              </thead>
              <tbody>
                {[...r.reviews].reverse().map((t) => (
                  <tr key={t.signal}>
                    <td>{date(t.signal)}</td>
                    <td>{t.execution ? date(t.execution) : "Sans ordre"}</td>
                    <td>
                      {t.triggers?.join(", ").replace(/(\d)\.(\d)/g, "$1,$2") ||
                        "Entrée"}
                    </td>
                    {visible.map((i) => (
                      <td key={i}>
                        {percent(t.weights[i] ?? targetCash(t.weights))}
                      </td>
                    ))}
                    <td>{euros(t.fee)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>
    </>
  );
}
function percentWidth(value: number) {
  return value * 100 + "%";
}
