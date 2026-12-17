import { Icon } from "../../components/Icon";
import { useState } from "react";
import { money, euroUnitPrice } from "../../lib/currency";
import { changeTone, date, number } from "../../lib/format";
import type { Asset } from "../../lib/types";
import type { JournalControls } from "./PortfolioTracker";
import type { PortfolioResult } from "./types";
import { AverageCost } from "./PositionsTable";
import { PeriodAttribution } from "./PeriodAttribution";
import "./attribution.css";

type Props = {
  journal: JournalControls["state"];
  assets: Asset[];
  held: Asset[];
  revision: string;
  positions: PortfolioResult["positions"];
  costs: Record<string, number | null>;
  save: JournalControls["recordAverageCost"];
};

export function AttributionPanel({
  journal,
  assets,
  held,
  revision,
  positions,
  costs,
  save,
}: Props) {
  const [period, setPeriod] = useState(false);
  const [sort, setSort] = useState("impact");
  const [expanded, setExpanded] = useState<string>();
  const marksById = new Map(
    positions.map((position) => [position.id, position]),
  );
  const correctedIds = new Set(
    journal.costCorrections?.map((row) => row.assetId),
  );
  const rows = held
    .filter((a) => journal.quantities[a.id] > 0)
    .map((asset) => {
      const id = asset.id,
        quantity = journal.quantities[id];
      const mark = marksById.get(id);
      const cost = costs[id];
      const average = cost != null && cost > 0 ? cost / quantity : undefined;
      const gain =
        mark && average !== undefined && cost != null
          ? mark.value - cost
          : undefined;
      const manual = correctedIds.has(id) || journal.openingPrices[id] != null;
      return { asset, quantity, mark, cost, average, gain, manual };
    });
  const known = rows.filter((r) => r.gain !== undefined);
  const sum = known.reduce((s, r) => s + (r.gain ?? 0), 0);
  const basis = known.reduce((s, r) => s + (r.cost ?? 0), 0);
  const max = Math.max(0.01, ...known.map((r) => Math.abs(r.gain ?? 0)));
  const displayPrice = (n: number) => (n < 1 ? euroUnitPrice(n) : money(n));
  const ordered = [...rows].sort((a, b) => {
    if (sort === "name") return a.asset.name.localeCompare(b.asset.name, "fr");
    if (sort === "missing")
      return Number(a.gain !== undefined) - Number(b.gain !== undefined);
    if (a.gain === undefined || b.gain === undefined)
      return Number(b.gain !== undefined) - Number(a.gain !== undefined);
    return sort === "loss"
      ? a.gain - b.gain
      : sort === "gain"
        ? b.gain - a.gain
        : Math.abs(b.gain) - Math.abs(a.gain);
  });
  return (
    <section className="attribution" aria-label="Attribution de performance">
      <div className="attr-switch">
        <button aria-pressed={!period} onClick={() => setPeriod(false)}>
          Mes titres actuels
        </button>
        <button aria-pressed={period} onClick={() => setPeriod(true)}>
          Sur une période
        </button>
      </div>
      {period ? (
        <PeriodAttribution
          journal={journal}
          assets={assets}
          revision={revision}
        />
      ) : (
        <>
          <div className="current-titles">
            {rows.length === 0 ? (
              <p>Tu ne détiens aucun titre actuellement.</p>
            ) : (
              <>
                <header className="current-balance">
                  <div>
                    <small>Gain ou perte sur les titres renseignés</small>
                    <h2 className={known.length ? changeTone(sum) : ""}>
                      {known.length ? money(sum) : "Non calculable"}{" "}
                      {basis > 0 && (
                        <span>{number((100 * sum) / basis, 2, true)} %</span>
                      )}
                    </h2>
                    <small>
                      {known.length} sur {rows.length} titres inclus · Hors
                      ventes et dividendes
                    </small>
                  </div>
                  <div className="balance-comparison">
                    <div>
                      <small>Coût d’achat</small>
                      <strong>{known.length ? money(basis) : "—"}</strong>
                    </div>
                    <Icon name="arrow" size={18} />
                    <div>
                      <small>Valeur actuelle</small>
                      <strong>{known.length ? money(basis + sum) : "—"}</strong>
                    </div>
                  </div>
                </header>
                <div className="current-toolbar">
                  <h3>Résultat par titre</h3>
                  <label>
                    Trier par{" "}
                    <select
                      aria-label="Trier par"
                      value={sort}
                      onChange={(e) => setSort(e.target.value)}
                    >
                      <option value="impact">Écart en euros</option>
                      <option value="gain">Gains en premier</option>
                      <option value="loss">Pertes en premier</option>
                      <option value="missing">À compléter</option>
                      <option value="name">Nom</option>
                    </select>
                  </label>
                </div>
                <div className="current-list">
                  <div
                    className="current-line current-labels"
                    aria-hidden="true"
                  >
                    <span>Titre · Quantité</span>
                    <span>Prix moyen</span>
                    <span>Dernier cours</span>
                    <span>Gain ou perte</span>
                    <span />
                  </div>
                  {ordered.map(
                    ({
                      asset,
                      quantity,
                      mark,
                      cost,
                      average,
                      gain,
                      manual,
                    }) => {
                      const open = expanded === asset.id;
                      const missing = average === undefined;
                      return (
                        <article key={asset.id} className="attr-holding">
                          <button
                            className="current-line current-toggle"
                            aria-expanded={open}
                            aria-label={
                              (open
                                ? "Masquer le calcul de "
                                : "Voir le calcul de ") + asset.name
                            }
                            onClick={() =>
                              setExpanded(open ? undefined : asset.id)
                            }
                          >
                            <span>
                              <b>{asset.name}</b>
                              <small>Qté {number(quantity, 12)}</small>
                            </span>
                            <span className="current-price">
                              {missing ? "—" : displayPrice(average)}
                            </span>
                            <span className="current-price">
                              {mark ? displayPrice(mark.price) : "—"}
                              {mark && <small>{date(mark.date)}</small>}
                            </span>
                            {gain !== undefined && cost != null ? (
                              <span className={changeTone(gain)}>
                                <b>
                                  {gain > 0 ? "+" : ""}
                                  {money(gain)}
                                </b>{" "}
                                <em>
                                  {number((100 * gain) / cost, 2, true)} %
                                </em>
                                <span className="current-meter">
                                  <i
                                    style={{
                                      width: (Math.abs(gain) / max) * 100 + "%",
                                    }}
                                  />
                                </span>
                              </span>
                            ) : (
                              <small>
                                {missing
                                  ? "Prix d’achat manquant"
                                  : "Cours indisponible"}
                              </small>
                            )}
                            <Icon
                              name={open ? "chevron-up" : "chevron"}
                              size={16}
                            />
                          </button>
                          {(open || missing) && (
                            <div className="current-details">
                              <div>
                                <span>Prix moyen par titre</span>
                                <AverageCost
                                  asset={asset}
                                  quantity={quantity}
                                  average={average}
                                  save={save}
                                />
                              </div>
                              {gain !== undefined && mark && cost != null ? (
                                <p>
                                  Valeur actuelle {money(mark.value)} − coût
                                  d’achat {money(cost)} = <b>{money(gain)}</b>.{" "}
                                  {manual
                                    ? "Le prix moyen tient compte d’une saisie manuelle."
                                    : "Le coût vient des achats enregistrés, frais d’achat inclus."}
                                </p>
                              ) : (
                                <p>
                                  {missing
                                    ? "Indique le prix moyen en euros figurant chez ton courtier. Cette saisie met aussi à jour Positions."
                                    : "Le dernier cours en euros manque pour cette comparaison."}
                                </p>
                              )}
                              {open && mark && (
                                <small>
                                  {number(quantity, 12)} ×{" "}
                                  {displayPrice(mark.price)} au{" "}
                                  {date(mark.date)} = {money(mark.value)}
                                </small>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    },
                  )}
                </div>
                <p>
                  Ouvre une ligne pour voir le calcul ou modifier le prix moyen.
                  Aucune date d’achat n’est nécessaire. Les titres sans prix
                  moyen ou sans cours sont exclus des totaux.
                </p>
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}
