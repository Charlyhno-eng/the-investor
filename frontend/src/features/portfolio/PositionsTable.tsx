import {
  Fragment,
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Link } from "react-router";
import { Icon } from "../../components/Icon";
import { NumberInput } from "../../components/NumberInput";
import { Tooltip } from "../../components/Tooltip";
import { stockCountry } from "../../lib/countries";
import { money } from "../../lib/currency";
import { categories, changeTone, date, percent } from "../../lib/format";
import type { Asset } from "../../lib/types";
import { RegressionDeviation, type Deviation } from "./RegressionDeviation";
import type { Quantities } from "./quantities";
import type { PortfolioResult } from "./types";
import { useMomentumScores } from "../momentum/useMomentumScores";
import { MomentumCell, MomentumHeading } from "../momentum/MomentumCell";

export function AverageCost({
  asset,
  quantity,
  average,
  save,
}: {
  asset: Asset;
  quantity: number;
  average?: number;
  save: (id: string, quantity: number, price: number) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  useEffect(() => {
    if (!editing && returnFocus.current) {
      trigger.current?.focus();
      returnFocus.current = false;
    }
  }, [editing]);
  function closeEditor() {
    returnFocus.current = true;
    setEditing(false);
    setError("");
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const price = Number(new FormData(event.currentTarget).get("average"));
    setSaving(true);
    setError("");
    try {
      await save(asset.id, quantity, price);
      closeEditor();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setSaving(false);
    }
  }
  if (!quantity) return "—";
  return editing ? (
    <form
      className="average-cost-form"
      onSubmit={(event) => void submit(event)}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !saving) closeEditor();
      }}
    >
      <input
        type="number"
        step="0.01"
        inputMode="decimal"
        autoFocus
        min={0}
        required
        disabled={saving}
        name="average"
        defaultValue={average?.toFixed(2)}
        aria-label={`Prix moyen d’achat de ${asset.name} (€)`}
      />
      <button
        className="secondary-button"
        disabled={saving}
        aria-label="Enregistrer"
        title="Enregistrer"
      >
        <Icon name="check" size={16} />
      </button>
      <button
        type="button"
        className="secondary-button"
        disabled={saving}
        aria-label="Annuler"
        title="Annuler"
        onClick={closeEditor}
      >
        <Icon name="close" size={16} />
      </button>
      {error && (
        <span className="error" role="alert">
          {error}
        </span>
      )}
    </form>
  ) : (
    <button
      className="secondary-button average-cost-button"
      ref={trigger}
      type="button"
      aria-label={`Modifier le prix moyen d’achat de ${asset.name}`}
      onClick={() => setEditing(true)}
    >
      {average === undefined ? "Renseigner" : money(average)}
    </button>
  );
}

export const PositionsTable = memo(function PositionsTable({
  assets,
  result,
  deviations,
  quantities,
  onQuantity,
  lockedAssetIds,
  onToggleLock,
  simulation,
  costs,
  onAverageCost,
}: {
  assets: Asset[];
  result: PortfolioResult | null;
  deviations: Deviation[];
  quantities: Quantities;
  onQuantity: (id: string, quantity: number) => void;
  lockedAssetIds: string[];
  onToggleLock?: (id: string) => void;
  simulation: boolean;
  costs?: Record<string, number | null>;
  onAverageCost?: (
    id: string,
    quantity: number,
    price: number,
  ) => Promise<void>;
}) {
  const momentum = useMomentumScores(assets);
  const positionsById = useMemo(
    () => new Map(result?.positions.map((position) => [position.id, position])),
    [result?.positions],
  );
  const deviationsById = useMemo(
    () => new Map(deviations.map((deviation) => [deviation.id, deviation])),
    [deviations],
  );
  const locks = useMemo(() => new Set(lockedAssetIds), [lockedAssetIds]);
  return (
    <div
      className={simulation ? "table-scroll" : "table-scroll holdings-overview"}
    >
      <table className="positions-table">
        <thead>
          <tr>
            <th>Actif</th>
            <th>Quantité détenue</th>
            {onAverageCost && <th>Prix moyen d’achat</th>}
            <th>Valeur en €</th>
            {onAverageCost && <th>Performance</th>}
            <th>Date du cours</th>
            <th>
              <MomentumHeading />
            </th>
            <th>
              Écart à la régression{" "}
              <Tooltip label="Écart à la régression sur cinq ans">
                Écart du dernier prix à la régression logarithmique des cinq
                dernières années, divisé par l’écart-type des résidus (n − 2).
                Vert : sous la tendance ; jaune : proche de la tendance ; rouge
                : au-dessus. Repères ± 1,5 σ. Si l’actif est récent, seul son
                historique disponible est utilisé ; les dates figurent au
                survol. Ce repère décrit le prix, sans garantir un signal
                d’achat ou de vente.
              </Tooltip>
            </th>
          </tr>
        </thead>
        <tbody>
          {assets.map((asset, index) => {
            const cost = costs?.[asset.id];
            const quantity = quantities[asset.id] ?? 0;
            const position = positionsById.get(asset.id);
            const performance =
              position && quantity > 0 && cost != null && cost > 0
                ? (position.value - cost) / cost
                : null;
            const deviation = deviationsById.get(asset.id);
            return (
              <Fragment key={asset.id}>
                {!simulation &&
                  (index === 0 ||
                    assets[index - 1].category !== asset.category) && (
                    <tr className="watchlist-class-heading">
                      <th colSpan={onAverageCost ? 8 : 6}>
                        <span>
                          {
                            categories.find((c) => c.id === asset.category)
                              ?.name
                          }{" "}
                          <b>
                            {
                              assets.filter(
                                (item) => item.category === asset.category,
                              ).length
                            }
                          </b>
                        </span>
                      </th>
                    </tr>
                  )}
                <tr
                  className={
                    index > 0 && assets[index - 1].category !== asset.category
                      ? "position-category-start"
                      : undefined
                  }
                >
                  <th>
                    <Link
                      to={
                        simulation
                          ? `/assets/${asset.id}`
                          : `/assets/${asset.id}?library=portfolio`
                      }
                    >
                      {asset.name}
                    </Link>
                    <small>
                      {asset.category === "stock"
                        ? `${stockCountry(asset)} · `
                        : ""}
                      {asset.unit}
                      {asset.category === "commodity"
                        ? " · quantité dans l’unité cotée"
                        : ""}
                    </small>
                  </th>
                  <td>
                    <label>
                      <span className="sr-only">Quantité {asset.name}</span>
                      <NumberInput
                        disabled={locks.has(asset.id)}
                        min={0}
                        max={1e15}
                        step="any"
                        value={quantities[asset.id] ?? 0}
                        onChange={(value) => onQuantity(asset.id, value)}
                      />
                    </label>
                    {onToggleLock && (
                      <button
                        type="button"
                        className="quantity-lock"
                        aria-label={`${locks.has(asset.id) ? "Déverrouiller" : "Verrouiller"} ${asset.name}`}
                        aria-pressed={locks.has(asset.id)}
                        title="Conserver cette quantité dans toutes les optimisations"
                        onClick={() => onToggleLock(asset.id)}
                      >
                        <Icon
                          name={locks.has(asset.id) ? "lock" : "unlock"}
                          size={18}
                        />
                      </button>
                    )}
                  </td>
                  {onAverageCost && (
                    <td>
                      <AverageCost
                        asset={asset}
                        quantity={quantity}
                        average={
                          cost == null || !quantity
                            ? undefined
                            : cost / quantity
                        }
                        save={onAverageCost}
                      />
                    </td>
                  )}
                  <td>{position ? money(position.value) : "—"}</td>
                  {onAverageCost && (
                    <td
                      className={changeTone(
                        performance === null ? null : performance * 100,
                      )}
                    >
                      {percent(performance, true)}
                    </td>
                  )}
                  <td className="watch-date">
                    {position ? date(position.date) : "—"}
                  </td>
                  <td>
                    <MomentumCell asset={asset} momentum={momentum} />
                  </td>
                  <td>
                    <RegressionDeviation deviation={deviation} />
                  </td>
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
});
