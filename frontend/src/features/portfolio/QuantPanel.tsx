import { useEffect, useState } from "react";
import { post } from "../../lib/api";
import { date, number, percent } from "../../lib/format";
import "./quant.css";

type Metrics = { volatility: number; sharpe: number | null };
type Report = {
  status: "ready";
  annual: number;
  count: number;
  start: string;
  end: string;
  before: Metrics;
  after: Metrics;
  cash: number;
  fees: number;
  dimensions: number;
  components: number[];
  rows: {
    id: string;
    name: string;
    date: string;
    weight: number;
    risk: number;
    classic: number;
    robust: number;
    low: number;
    high: number;
    price: number;
    buy: number;
    target: number;
    after: number;
    allowed: boolean;
  }[];
};
const euro = (x: number) => number(x) + " €";
function Bar({ value }: { value: number }) {
  return (
    <div className="quant-bar">
      <span
        style={{
          width: Math.min(100, Math.abs(value) * 100) + "%",
          background: value < 0 ? "#dc925c" : undefined,
        }}
      />
      {percent(value)}
    </div>
  );
}
export function QuantPanel({
  holdings,
  locks,
}: {
  holdings: string;
  locks: string[];
}) {
  const [settings, set] = useState({
    years: 3,
    amount: 1000,
    fee: 0.005,
    goal: "robust",
  });
  const [report, show] = useState<Report>();
  const [error, fail] = useState("");
  const key = JSON.stringify({
    ...settings,
    holdings: JSON.parse(holdings),
    locked_asset_ids: locks,
  });
  const [dirty, mark] = useState(false);
  const [revision, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    let attempts = 0;
    async function run() {
      try {
        const data = await post<Report | { status: "pending" }>(
          "/portfolio/quantitative",
          JSON.parse(key),
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (data.status === "pending" && ++attempts >= 60)
          throw Error("Import en cours. Relancez le calcul dans un instant.");
        if (data.status === "pending") timer = window.setTimeout(run, 2000);
        else show(data);
      } catch (e) {
        if (!controller.signal.aborted) fail((e as Error).message);
      }
    }
    void run();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [key, revision]);
  const r = report;
  return (
    <section className="quant">
      <h3>Investir un versement</h3>
      <p>
        Simulation sur les lignes détenues, sans vente ni modification des
        positions. Les achats rapprochent les poids de la cible choisie, sous
        contrainte de budget.
      </p>
      <form
        onChange={() => {
          mark(true);
        }}
        onSubmit={(e) => {
          e.preventDefault();
          mark(false);
          const f = new FormData(e.currentTarget);
          fail("");
          show(undefined);
          set({
            amount: Number(f.get("amount")),
            fee: Number(f.get("fee")) / 100,
            years: Number(f.get("years")),
            goal: String(f.get("goal")),
          });
          retry((v) => v + 1);
        }}
      >
        <label>
          Versement (€)
          <input
            required
            type="number"
            step=".01"
            min=".01"
            max="1000000000"
            name="amount"
            defaultValue="1000"
          />
        </label>
        <label>
          Frais (%)
          <input
            required
            name="fee"
            type="number"
            min="0"
            max="10"
            step=".01"
            defaultValue=".5"
          />
        </label>
        <label>
          Historique
          <select name="years" defaultValue="3">
            {[1, 3, 5, 10].map((y) => (
              <option key={y} value={y}>
                {y} {y === 1 ? "an" : "ans"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Cible
          <select name="goal">
            <option value="robust">Variance minimale · bootstrap</option>
            <option value="variance">Variance minimale</option>
            <option value="equal">Équipondération</option>
            <option value="risk">Parité de risque</option>
            <option value="diversify">Diversification maximale</option>
            <option value="sharpe">Sharpe maximal</option>
          </select>
        </label>
        <button className="primary-button">Calculer</button>
      </form>
      {dirty ? (
        <p>Paramètres modifiés. Relancez le calcul.</p>
      ) : error ? (
        <p role="status">{error}</p>
      ) : !r ? (
        <p role="status">Calcul des 1 000 allocations…</p>
      ) : (
        <>
          <p>
            {r.count} rendements communs en EUR du {date(r.start)} au{" "}
            {date(r.end)} · {r.annual} périodes/an · taux sans risque nul.
          </p>
          <div className="quant-grid">
            <div>
              Achats<strong>{euro(settings.amount - r.cash - r.fees)}</strong>
              Frais {euro(r.fees)} · solde {euro(r.cash)}
            </div>
            <div>
              Volatilité annualisée
              <strong>
                {percent(r.before.volatility)} → {percent(r.after.volatility)}
              </strong>
            </div>
            <div>
              Sharpe historique
              <strong>
                {[r.before, r.after]
                  .map((m) => (m.sharpe == null ? "—" : number(m.sharpe)))
                  .join(" → ")}
              </strong>
            </div>
          </div>
          {!r.rows.some((p) => p.buy > 0) && (
            <p>Aucun achat réalisable avec ce budget et ces contraintes.</p>
          )}
          <div className="table-scroll">
            <table className="positions-table">
              <thead>
                <tr>
                  {[
                    "Position",
                    "Cours EUR",
                    "Quantité à acheter",
                    "Hors frais",
                    "Poids actuel",
                    "Cible",
                    "Après",
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {r.rows.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td>
                      {number(p.price, 8)} · {date(p.date)}
                    </td>
                    <td>{p.allowed ? number(p.buy, 12) : "Hors achats"}</td>
                    <td>{euro(p.buy * p.price)}</td>
                    <td>{percent(p.weight)}</td>
                    <td>{percent(p.target)}</td>
                    <td>{percent(p.after)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Actions et ETF entiers, cryptos fractionnaires. Les autres actifs et
            les lignes verrouillées restent inchangés. Les indicateurs
            appliquent des poids fixes à l’historique, avec solde non rémunéré.
            Les frais réduisent le budget disponible.
          </p>
          <h3>Risque et diversification actuels</h3>
          <div className="quant-grid">
            <div>
              Dimensions effectives
              <strong>
                {number(r.dimensions)} sur {r.rows.length}
              </strong>
            </div>
            <div>
              Première composante<strong>{percent(r.components[0])}</strong>de
              la variance pondérée
            </div>
          </div>
          <div className="table-scroll">
            <table className="positions-table">
              <thead>
                <tr>
                  <th>Position</th>
                  <th>Capital</th>
                  <th>Contribution au risque</th>
                </tr>
              </thead>
              <tbody>
                {r.rows.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td>
                      <Bar value={p.weight} />
                    </td>
                    <td>
                      <Bar value={p.risk} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Une contribution négative réduit la volatilité d’ensemble sur cette
            période.
          </p>
          <details>
            <summary>Analyse en composantes principales (ACP)</summary>
            <p>
              Part de variance par axe de la covariance des rendements pondérés.
              Le nombre effectif est l’exponentielle de l’entropie de ces parts.
            </p>
            {r.components.map((v, i) => (
              <div key={i}>
                Axe {i + 1}
                <Bar value={v} />
              </div>
            ))}
          </details>
          <h3>Stabilité des poids à variance minimale</h3>
          <p>
            1 000 tirages de blocs circulaires de 20 séances communes. La cible
            robuste est la moyenne des optimisations. La plage centrale décrit
            leur dispersion historique, sans garantie future.
          </p>
          <div className="table-scroll">
            <table className="positions-table">
              <thead>
                <tr>
                  <th>Position</th>
                  <th>Classique</th>
                  <th>Robuste</th>
                  <th>Plage centrale à 90 %</th>
                </tr>
              </thead>
              <tbody>
                {r.rows.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td>{percent(p.classic)}</td>
                    <td>{percent(p.robust)}</td>
                    <td>
                      {percent(p.low)} – {percent(p.high)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
