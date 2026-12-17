import { useMemo, useState } from "react";
import { money } from "../../lib/currency";
import { date, number, changeTone } from "../../lib/format";
import type { Asset } from "../../lib/types";
import { today, type PortfolioJournal } from "./portfolioJournal";
import { periods, periodStart, useClosingMarks } from "./useClosingMarks";
import { attribution, undocumented } from "./attribution";
import "./attribution.css";

export function PeriodAttribution({
  journal,
  assets,
  revision,
}: {
  journal: PortfolioJournal;
  assets: Asset[];
  revision: string;
}) {
  const [period, setPeriod] = useState(periods[2]);
  const [retry, setRetry] = useState(0);
  const end = today(),
    start = periodStart(end, period.months);
  const missing = undocumented(journal, end);
  const ids = [
    ...new Set(
      journal.trades.map((t) => t.assetId).filter((id) => !missing.has(id)),
    ),
  ].sort();
  const response = useClosingMarks(
    ids.length
      ? JSON.stringify({ asset_ids: ids, start, attribution: true })
      : undefined,
    revision + ":" + retry,
  );
  const data = response?.data;
  const result = useMemo(
    () =>
      data?.breakdown
        ? attribution(journal, data.histories, data.breakdown, start, end)
        : undefined,
    [journal, data, start, end],
  );
  const name = (id: string) =>
    assets.find((a) => a.id === id)?.name ??
    journal.trades.find((t) => t.assetId === id)?.name ??
    id;
  const rows = result?.rows ?? [];
  const total = (key: "net" | "fees" | "dividends" | "fx" | "price") =>
    rows.reduce((sum, r) => sum + r[key], 0);
  const max = Math.max(0.01, ...rows.map((r) => Math.abs(r.net)));
  return (
    <section aria-label="Résultat sur la période">
      <header>
        <div>
          <h2>Résultat sur la période</h2>
          <small>
            Clôtures du {date(start)} au {date(end)} · Titres en euros
          </small>
        </div>
        <div className="range-buttons">
          {periods.map((p) => (
            <button
              key={p.label}
              aria-pressed={period === p}
              onClick={() => setPeriod(p)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </header>
      <p>
        Cette vue compare la valeur des titres entre deux clôtures, en tenant
        compte des achats et des ventes. Un titre peut baisser sur la période
        tout en valant plus que ton prix d’achat.
      </p>
      {missing.size > 0 && (
        <p className="attr-warning">
          Hors calcul · {[...missing].map(name).join(", ")}. Pour ces lignes,
          une quantité a été saisie sans opération correspondante. Le prix moyen
          seul ne permet pas de savoir quand tu détenais ces titres.
        </p>
      )}
      {!ids.length ? (
        <p>
          Aucun historique complet. Pour les prochains achats et ventes,
          enregistre la date, la quantité et le prix dans « Suivi et opérations
          ».
        </p>
      ) : response?.error || (data && !data.breakdown) ? (
        <p role="alert">
          {response?.error ||
            "Attribution indisponible. Relance le serveur de l’application."}{" "}
          <button
            className="secondary-button"
            onClick={() => setRetry(retry + 1)}
          >
            Réessayer
          </button>
        </p>
      ) : !result ? (
        <p role="status">Reconstitution des positions…</p>
      ) : (
        <>
          {result.excluded.length > 0 && (
            <p className="attr-warning">
              Résultat partiel · Cours ou change insuffisants pour{" "}
              {result.excluded.map(name).join(", ")}. Ces lignes sont exclues de
              toute la période.
            </p>
          )}
          {rows.length === 0 ? (
            <p>Aucune position valorisable sur la période.</p>
          ) : (
            <>
              <p>
                <b>
                  {rows.length === 1
                    ? "Une seule ligne incluse"
                    : rows.length + " lignes incluses"}
                </b>{" "}
                · {rows.map((r) => name(r.id)).join(", ")}.
              </p>
              <div className="attr-summary">
                <div>
                  <small>Variation nette des lignes incluses</small>
                  <strong className={changeTone(total("net"))}>
                    {money(total("net"))}
                  </strong>
                </div>
                <div>
                  <small>Performance des lignes incluses</small>
                  <strong className={changeTone(result.performance)}>
                    {number(result.performance, 2, true)} %
                  </strong>
                </div>
              </div>
              <p>
                La variation en euros additionne l’effet du cours, du change et
                les dividendes estimés, puis déduit les frais. La contribution
                indique combien de points chaque ligne ajoute ou retire au
                pourcentage affiché.
              </p>
              <div className="attr-table table-scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Actif",
                        "Variation nette",
                        "Contribution",
                        "Cours",
                        "Change",
                        "Dividendes",
                        "Frais",
                      ].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id}>
                        <th>
                          {name(r.id)}
                          {r.closed && <small>Position soldée</small>}
                          <div className="attr-bar">
                            <i
                              style={{
                                width: (Math.abs(r.net) / max) * 50 + "%",
                                left: r.net >= 0 ? "50%" : undefined,
                                right: r.net < 0 ? "50%" : undefined,
                                background: r.net >= 0 ? "#77cbb3" : "#f38994",
                              }}
                            />
                          </div>
                        </th>
                        <td className={changeTone(r.net)}>{money(r.net)}</td>
                        <td className={changeTone(r.points)}>
                          {number(r.points, 2, true)} pts
                        </td>
                        <td>{money(r.price)}</td>
                        <td>{money(r.fx)}</td>
                        <td>
                          {money(r.dividends)}
                          {r.partial ? " *" : ""}
                        </td>
                        <td>{money(-r.fees)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th>Total</th>
                      <td>{money(total("net"))}</td>
                      <td>{number(result.performance, 2, true)} pts</td>
                      <td>{money(total("price"))}</td>
                      <td>{money(total("fx"))}</td>
                      <td>{money(total("dividends"))}</td>
                      <td>{money(-total("fees"))}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              {rows.some((r) => r.partial) && (
                <p>
                  * Historique de dividendes incomplet ou absent. Seuls les
                  détachements connus sont inclus.
                </p>
              )}
              <p>
                Les contributions en points s’additionnent à la performance des
                titres, hors liquidités. Les gains en euros incluent les
                positions revendues.
              </p>
              <details>
                <summary>Comment lire ces résultats ?</summary>
                <p>
                  Seules les lignes entièrement documentées par des opérations
                  datées sont incluses. Les opérations du premier jour sont déjà
                  comprises dans la clôture initiale.
                </p>
                <p>
                  Chaque jour, le gain après frais est rapporté à la valeur de
                  la veille augmentée des achats du jour. Les ventes sortent en
                  fin de journée. Les rendements sont composés et chaque
                  contribution est pondérée par la performance cumulée jusqu’à
                  la veille.
                </p>
                <p>
                  Le change s’applique à la position de la veille. Le reste de
                  la variation, y compris les écarts d’exécution, est attribué
                  au cours. Les cours sont reportés au maximum sept jours. Les
                  dividendes bruts sont estimés au détachement sur la quantité
                  de la veille, sans ajouter les flux du compte ni déduire la
                  fiscalité.
                </p>
              </details>
            </>
          )}
        </>
      )}
    </section>
  );
}
