import { useEffect, useRef, useState, type FormEvent } from "react";
import { euroUnitPrice, money } from "../../lib/currency";
import { date, number } from "../../lib/format";
import type { Asset } from "../../lib/types";
import type { Quantities } from "./quantities";
import { today, type PortfolioJournal, type Trade } from "./portfolioJournal";

export type JournalControls = {
  assets: Asset[];
  state: PortfolioJournal;
  recordTrade: (trade: Trade, original?: Trade) => Promise<void>;
  recordAverageCost: (
    id: string,
    quantity: number,
    price: number,
  ) => Promise<void>;
};

function TradeForm({
  assets,
  quantities,
  recordTrade,
  editing,
  finishEdit,
}: {
  assets: Asset[];
  quantities: Quantities;
  recordTrade: JournalControls["recordTrade"];
  editing?: Trade;
  finishEdit: () => void;
}) {
  const [side, setSide] = useState<Trade["side"]>(editing?.side ?? "buy");
  const [assetId, setAssetId] = useState(editing?.assetId ?? "");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (editing) heading.current?.focus();
  }, [editing]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const eligible = assets.filter(
    (asset) =>
      asset.metric === "price" &&
      (side === "buy" || (quantities[asset.id] ?? 0) > 0),
  );
  const asset = editing
    ? { id: editing.assetId, name: editing.name }
    : eligible.find((item) => item.id === assetId);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!asset || pending.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const trade: Trade = {
      ...editing,
      id: editing?.id ?? crypto.randomUUID(),
      assetId: asset.id,
      name: asset.name,
      side,
      date: String(data.get("date")),
      quantity: Number(data.get("quantity")),
      price: Number(data.get("price")),
      fees: Number(data.get("fees")),
    };
    setMessage("");
    setError("");
    pending.current = true;
    setSaving(true);
    try {
      await recordTrade(trade, editing);
      if (editing) {
        finishEdit();
        return;
      }
      form.reset();
      setMessage(side === "buy" ? "Achat enregistré." : "Vente enregistrée.");
    } catch (error) {
      setError((error as Error).message);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return (
    <section className="trade-card" aria-labelledby="trade-title">
      <header className="trade-card-heading">
        <div>
          <h2
            id="trade-title"
            ref={heading}
            tabIndex={editing ? -1 : undefined}
          >
            {editing ? "Corriger une opération" : "Nouvelle opération"}
          </h2>
          {editing && (
            <p>
              {editing.side === "buy" ? "Achat" : "Vente"} · {editing.name}
            </p>
          )}
        </div>
      </header>
      {!editing && (
        <div
          className="tracker-actions"
          role="group"
          aria-label="Type d’opération"
        >
          {(["buy", "sell"] as const).map((value) => (
            <button
              key={value}
              type="button"
              className="trade-side"
              aria-pressed={side === value}
              disabled={saving}
              onClick={() => {
                setSide(value);
                setMessage("");
                setError("");
              }}
            >
              {value === "buy" ? "Acheter" : "Vendre"}
            </button>
          ))}
        </div>
      )}
      <form className="trade-form" onSubmit={(event) => void submit(event)}>
        {!editing && (
          <label className="trade-asset">
            Actif
            <select
              aria-label="Actif"
              value={asset ? asset.id : ""}
              onChange={(event) => setAssetId(event.target.value)}
              required
              disabled={saving}
            >
              <option value="">
                {eligible.length
                  ? "Choisir un actif"
                  : "Aucun actif disponible"}
              </option>
              {eligible.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Date de l’opération
          <input
            name="date"
            type="date"
            defaultValue={editing?.date ?? today()}
            max={today()}
            required
            disabled={saving}
          />
        </label>
        <label>
          Quantité
          <input
            name="quantity"
            inputMode="decimal"
            defaultValue={editing?.quantity}
            type="number"
            min={0}
            step="any"
            required
            disabled={saving}
          />
        </label>
        <label>
          Prix exécuté (€ par unité)
          <input
            name="price"
            inputMode="decimal"
            defaultValue={editing?.price}
            type="number"
            min={0}
            step="any"
            required
            disabled={saving}
          />
        </label>
        <label>
          Frais (€)
          <input
            name="fees"
            inputMode="decimal"
            type="number"
            min={0}
            step="any"
            defaultValue={editing?.fees ?? 0}
            disabled={saving}
          />
        </label>
        <div className="trade-submit">
          <button
            className="trade-primary"
            disabled={!asset || saving}
            type="submit"
          >
            {editing
              ? "Enregistrer la correction"
              : side === "buy"
                ? "Enregistrer l’achat"
                : "Enregistrer la vente"}
          </button>
          {editing && (
            <button
              className="secondary-button"
              type="button"
              disabled={saving}
              onClick={finishEdit}
            >
              Annuler
            </button>
          )}
        </div>
      </form>
      {!editing && side === "sell" && asset && (
        <p className="fine-print">
          Quantité disponible : {number(quantities[asset.id], 12)}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}

export function PortfolioTracker({
  journal,
  quantities,
}: {
  journal: JournalControls;
  quantities: Quantities;
}) {
  const [editing, setEditing] = useState<Trade>();
  const trades = [...journal.state.trades].sort(
    (a, b) =>
      b.date.localeCompare(a.date) || (b.sequence ?? 0) - (a.sequence ?? 0),
  );
  return (
    <div className="operations-layout">
      <TradeForm
        key={editing?.id ?? "record"}
        assets={journal.assets}
        quantities={quantities}
        recordTrade={journal.recordTrade}
        editing={editing}
        finishEdit={() => setEditing(undefined)}
      />
      <section className="trade-card" aria-labelledby="trades-title">
        <header className="trade-card-heading">
          <h2 id="trades-title">Opérations</h2>
        </header>
        {trades.length ? (
          <div className="table-scroll">
            <table className="positions-table tracker-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Actif</th>
                  <th>Quantité</th>
                  <th>Prix exécuté</th>
                  <th>Frais</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {trades.map((trade) => (
                  <tr key={trade.id}>
                    <td>{date(trade.date)}</td>
                    <td>
                      <span className="trade-kind" data-side={trade.side}>
                        {trade.side === "buy" ? "Achat" : "Vente"}
                      </span>
                    </td>
                    <th>{trade.name}</th>
                    <td>{number(trade.quantity, 12)}</td>
                    <td>{euroUnitPrice(trade.price)}</td>
                    <td>{money(trade.fees)}</td>
                    <td>
                      <button
                        type="button"
                        className="secondary-button"
                        aria-label={`Corriger ${trade.side === "buy" ? "l’achat" : "la vente"} de ${trade.name}`}
                        onClick={() => setEditing(trade)}
                      >
                        Corriger
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="trade-empty">Aucune opération enregistrée.</p>
        )}
      </section>
    </div>
  );
}
