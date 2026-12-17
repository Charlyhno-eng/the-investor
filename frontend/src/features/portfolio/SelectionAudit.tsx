import { useState } from "react";
import { post } from "../../lib/api";
import { date, number, percent } from "../../lib/format";
import type { Ready } from "./ValidationPanel";
import "./quant.css";

type Report = {
  psr: number;
  interval: number[] | null;
  dsr: number | null;
  pbo: number | null;
  folds: { column: number; start: number; end: number; gain: number }[];
};
function download(ready: Ready) {
  const content = [
    "date,strategie",
    ...ready.equity.map((p) => p.time + "," + p.strategy),
  ].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type: "text/csv" }));
  a.download = "validation.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function SelectionAudit({ ready }: { ready: Ready }) {
  const [result, set] = useState<Report>();
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const [names, label] = useState<string[]>([]);
  const points = ready.equity;
  return (
    <details className="quant validation-details">
      <summary>Robustesse et risque de surapprentissage</summary>
      {points.length < 121 ? (
        <p>120 rendements au minimum sont nécessaires.</p>
      ) : (
        <>
          <p>
            Calculez le Sharpe probabiliste et sa dispersion sur la méthode
            testée. Pour mesurer l’effet de la sélection, joignez toutes les
            autres variantes essayées sur les mêmes dates, y compris les échecs.
          </p>
          <details>
            <summary>Préparer les variantes</summary>
            <p>
              Sélectionnez ensemble les exports CSV des autres validations, ou
              un fichier avec une colonne date et une colonne de capital net par
              variante. Exemple d’en-tête « date,lente,rapide ». Dates
              AAAA-MM-JJ identiques et dans le même ordre, point décimal. La
              méthode affichée est ajoutée automatiquement. Maximum 199 autres
              variantes.
            </p>
            <button
              type="button"
              className="secondary-button"
              onClick={() => download(ready)}
            >
              Exporter la courbe CSV
            </button>
          </details>
          <form
            onChange={() => {
              set(undefined);
              fail("");
            }}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              wait(true);
              fail("");
              set(undefined);
              try {
                const files = (f.getAll("trials") as File[]).filter(
                  (file) => file.name,
                );
                const equity = points.map((p) => [p.strategy]);
                const columns = ["Méthode testée"];
                for (const file of files) {
                  const [header, ...lines] = (await file.text())
                    .trim()
                    .split(/\r?\n/);
                  const titles = header.split(",").slice(1);
                  if (!titles.length || lines.length !== points.length)
                    throw Error("Vérifiez les colonnes et la longueur du CSV.");
                  if (columns.length + titles.length > 200)
                    throw Error("Maximum 199 autres variantes.");
                  columns.push(
                    ...titles.map((t) =>
                      titles.length === 1 ? file.name : file.name + " · " + t,
                    ),
                  );
                  lines.forEach((line, i) => {
                    const [day, ...values] = line.split(",");
                    if (
                      day !== points[i].time ||
                      values.length !== titles.length ||
                      values.some(
                        (v) => !Number.isFinite(Number(v)) || Number(v) <= 0,
                      )
                    )
                      throw Error(
                        "Date ou valeur invalide à la ligne " + (i + 2),
                      );
                    equity[i].push(...values.map(Number));
                  });
                }
                if (!files.length && f.get("effective"))
                  throw Error(
                    "Joignez les autres variantes pour corriger le Sharpe.",
                  );
                label(columns);
                set(
                  await post<Report>("/portfolio/robustness", {
                    equity,
                    effective: Number(f.get("effective")) || null,
                  }),
                );
              } catch (e) {
                fail((e as Error).message);
              } finally {
                wait(false);
              }
            }}
          >
            <label>
              Autres variantes (facultatif)
              <input
                disabled={busy}
                multiple
                type="file"
                accept=".csv"
                name="trials"
              />
            </label>
            <label>
              Essais indépendants estimés (facultatif)
              <input
                disabled={busy}
                name="effective"
                type="number"
                step="any"
                min="2"
                max="200"
              />
            </label>
            <button disabled={busy} className="primary-button">
              {busy ? "Calcul…" : "Analyser la robustesse"}
            </button>
          </form>
          {error && <p role="alert">{error}</p>}
          {result && (
            <>
              <div className="quant-grid">
                <div>
                  Sharpe probabiliste (PSR)
                  <strong>{percent(result.psr)}</strong>Seuil de Sharpe nul
                </div>
                <div>
                  Sharpe annualisé · plage à 90 %
                  <strong>
                    {result.interval
                      ? result.interval.map((v) => number(v)).join(" à ")
                      : "Indisponible"}
                  </strong>
                  1 000 tirages de blocs de 20 séances
                </div>
                <div>
                  Sharpe corrigé (DSR)<strong>{percent(result.dsr)}</strong>
                  Requiert les variantes et le nombre effectif d’essais
                </div>
                <div>
                  Surapprentissage (PBO)<strong>{percent(result.pbo)}</strong>
                  Requiert plusieurs variantes à risque mesurable
                </div>
              </div>
              <p>
                PSR et DSR sont des estimations sous hypothèse d’indépendance
                temporelle. La correction dépend de la dispersion des Sharpe et
                du nombre d’essais indépendants estimé. Une forte corrélation
                entre variantes réduit ce nombre. Le bootstrap circulaire
                annualise sur 252 séances.
              </p>
              {names.length > 1 && (
                <>
                  <p>
                    Sur {names.length} variantes, la PBO mesure la fréquence à
                    laquelle le meilleur Sharpe sur quatre blocs sur huit finit
                    à la médiane ou en dessous sur les quatre autres (70
                    découpages).
                  </p>
                  <h3>Sélection chronologique</h3>
                  <p>
                    À chaque étape, le meilleur Sharpe cumulé sur les blocs
                    précédents désigne la variante du bloc suivant. Les frais de
                    changement entre variantes ne sont pas simulés. Les blocs à
                    sélection indéfinie sont écartés.
                  </p>
                  <div className="table-scroll">
                    <table className="positions-table">
                      <thead>
                        <tr>
                          <th>Période de test</th>
                          <th>Variante retenue</th>
                          <th>Rendement net</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.folds.map((f) => (
                          <tr key={f.start}>
                            <td>
                              {date(points[f.start].time)} –{" "}
                              {date(points[f.end].time)}
                            </td>
                            <td>{names[f.column]}</td>
                            <td>{percent(f.gain)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
              <p>
                Ces diagnostics historiques ne valident pas la performance
                future.
              </p>
            </>
          )}
        </>
      )}
    </details>
  );
}
