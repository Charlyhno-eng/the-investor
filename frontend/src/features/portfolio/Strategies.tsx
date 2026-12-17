import { useLibrarySelection } from "../../lib/useLibrarySelection";
import { Fragment, lazy, useMemo, useState } from "react";
import { Icon } from "../../components/Icon";
import type { Asset } from "../../lib/types";
import { PortfolioPanel } from "./PortfolioPanel";
import {
  builtIns,
  downsideStrategy,
  type StrategyStore as Store,
} from "./useStrategies";

const Sp500Workspace = lazy(() =>
  import("./Sp500Workspace").then(({ Sp500Workspace }) => ({
    default: Sp500Workspace,
  })),
);
const LariWorkspace = lazy(() =>
  import("./LariWorkspace").then(({ LariWorkspace }) => ({
    default: LariWorkspace,
  })),
);
const categoryOrder = (asset: Asset) =>
  asset.category === "stock" ? 0 : asset.category === "crypto" ? 1 : 2;

export function StrategyLibrary({ store }: { store: Store }) {
  const list = useLibrarySelection<HTMLDivElement>(store.selected.id);
  const [name, setName] = useState("");
  return (
    <aside className="asset-library strategy-library">
      <div className="library-heading">
        <h2>Stratégies</h2>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim()) {
            store.create(name);
            setName("");
          }
        }}
      >
        <input
          id="strategy-name"
          aria-label="Nouvelle stratégie"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nouvelle stratégie"
          maxLength={80}
          required
        />
        <button
          className="primary-button"
          type="submit"
          aria-label="Créer une stratégie"
          title="Créer une stratégie"
        >
          <Icon name="plus" size={18} />
        </button>
      </form>
      <div ref={list} className="strategy-list">
        {[...store.strategies, ...builtIns].map((strategy, index) => {
          const builtIn = builtIns.includes(strategy);
          return (
            <Fragment key={strategy.id}>
              {(index === 0 || index === store.strategies.length) && (
                <div className="strategy-group">
                  {builtIn ? "Intégrées" : "Personnelles"}
                  <span>
                    {builtIn ? builtIns.length : store.strategies.length}
                  </span>
                </div>
              )}
              <button
                className={[
                  store.selected.id === strategy.id ? "selected" : "",
                  builtIn ? "strategy-built-in" : "",
                ].join(" ")}
                aria-pressed={store.selected.id === strategy.id}
                onClick={() => store.select(strategy.id)}
              >
                <span className="strategy-list-title">
                  <Icon
                    name={
                      !builtIn
                        ? "layers"
                        : strategy.id === downsideStrategy.id
                          ? "shield"
                          : strategy.id === "builtin-cac40" ||
                              strategy.id === "builtin-sp500-rotation"
                            ? "analysis"
                            : "balance"
                    }
                    size={17}
                  />
                  {strategy.name}
                </span>
                {builtIn ? (
                  <small>
                    {strategy.id === downsideStrategy.id
                      ? "S&P 500 PEA · PSP5"
                      : strategy.id === "builtin-cac40" ||
                          strategy.id === "builtin-sp500-rotation"
                        ? "Rotation annuelle"
                        : "Lari · Actions par paliers"}
                  </small>
                ) : (
                  <small>
                    {Object.keys(strategy.quantities).length}{" "}
                    {Object.keys(strategy.quantities).length === 1
                      ? "actif"
                      : "actifs"}
                  </small>
                )}
              </button>
            </Fragment>
          );
        })}
      </div>
    </aside>
  );
}
export function StrategyWorkspace({
  store,
  assets,
  eligibleAssetIds,
  onImport,
}: {
  store: Store;
  assets: Asset[];
  eligibleAssetIds: string[];
  onImport: () => void;
}) {
  const [composerCollapsed, setComposerCollapsed] = useState(() => {
    try {
      return (
        localStorage.getItem("investor-strategy-composer-collapsed") === "true"
      );
    } catch {
      return false;
    }
  });
  const [assetId, setAssetId] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const strategy = store.selected;
  const builtIn = builtIns.includes(strategy);
  const { quantities } = strategy;
  const available = useMemo(() => {
    if (builtIn) return [];
    const eligible = new Set(eligibleAssetIds);
    return assets
      .filter(({ id }) => eligible.has(id) && !(id in quantities))
      .sort(
        (a, b) =>
          categoryOrder(a) - categoryOrder(b) ||
          a.name.localeCompare(b.name, "fr"),
      );
  }, [assets, builtIn, eligibleAssetIds, quantities]);
  return (
    <>
      {store.error && (
        <p className="error" role="alert">
          {store.error}
        </p>
      )}
      {strategy.id === "builtin-lari" ||
      strategy.id === "builtin-cac40" ||
      strategy.id === "builtin-sp500-rotation" ? (
        <LariWorkspace
          key={strategy.id}
          us={strategy.id === "builtin-sp500-rotation"}
          annual={
            strategy.id === "builtin-cac40" ||
            strategy.id === "builtin-sp500-rotation"
          }
          title={strategy.name}
        />
      ) : builtIn ? (
        <Sp500Workspace key={strategy.id} assets={assets} />
      ) : (
        <>
          <PortfolioPanel
            key={strategy.id}
            validationAssets={assets}
            title={strategy.name}
            simulation
            positionsHeader={
              <>
                <div className="strategy-toolbar">
                  <div className="strategy-toolbar-heading">
                    <div>
                      <button
                        type="button"
                        className="strategy-composer-toggle"
                        aria-expanded={!composerCollapsed}
                        aria-controls="strategy-composer-body"
                        onClick={() => {
                          const next = !composerCollapsed;
                          setComposerCollapsed(next);
                          try {
                            localStorage.setItem(
                              "investor-strategy-composer-collapsed",
                              String(next),
                            );
                          } catch {
                            /* Keep the toggle usable when storage is unavailable. */
                          }
                        }}
                      >
                        <Icon
                          name={
                            composerCollapsed ? "chevron-down" : "chevron-up"
                          }
                          size={16}
                        />
                        Composer la stratégie
                      </button>
                    </div>
                    <div className="strategy-management">
                      {confirmDelete === strategy.id ? (
                        <div
                          className="strategy-delete-confirm"
                          role="group"
                          aria-label="Confirmer la suppression"
                        >
                          <span>Supprimer « {strategy.name} » ?</span>
                          <button
                            className="secondary-button"
                            onClick={() => {
                              store.remove(strategy.id);
                              setConfirmDelete(null);
                            }}
                          >
                            Confirmer la suppression
                          </button>
                          <button
                            className="secondary-button"
                            onClick={() => setConfirmDelete(null)}
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <button
                          className="secondary-button strategy-delete"
                          onClick={() => setConfirmDelete(strategy.id)}
                        >
                          Supprimer la stratégie
                        </button>
                      )}
                    </div>
                  </div>
                  <div id="strategy-composer-body" hidden={composerCollapsed}>
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        const id = available.some((a) => a.id === assetId)
                          ? assetId
                          : available[0]?.id;
                        if (id) {
                          store.update({
                            ...strategy,
                            quantities: { ...strategy.quantities, [id]: 0 },
                          });
                          setAssetId("");
                        }
                      }}
                    >
                      <div className="strategy-watchlist-field">
                        <label htmlFor="strategy-asset">
                          <Icon name="star" size={14} /> Ajouter un actif{" "}
                          <span>· Watchlist et portfolio</span>
                        </label>
                        <select
                          id="strategy-asset"
                          aria-label="Ajouter un actif"
                          value={
                            available.some((a) => a.id === assetId)
                              ? assetId
                              : (available[0]?.id ?? "")
                          }
                          onChange={(e) => setAssetId(e.target.value)}
                          disabled={!available.length}
                        >
                          {!available.length && (
                            <option value="">
                              {eligibleAssetIds.length
                                ? "Tous les actifs sont ajoutés"
                                : "Aucun actif disponible"}
                            </option>
                          )}
                          {available.map((asset) => (
                            <option key={asset.id} value={asset.id}>
                              {asset.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="strategy-add-actions">
                        <button
                          className="primary-button"
                          disabled={!available.length}
                        >
                          <Icon name="plus" size={15} /> Ajouter
                        </button>
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={onImport}
                        >
                          <Icon name="plus" size={15} /> Importer un actif
                        </button>
                      </div>
                    </form>
                    {!available.length && (
                      <p className="strategy-watchlist-note">
                        {eligibleAssetIds.length
                          ? "Tous les actifs de votre watchlist et de votre portfolio sont déjà dans cette stratégie."
                          : "Votre watchlist et votre portfolio sont vides. Ajoutez-y des actifs depuis la bibliothèque pour les retrouver ici."}
                      </p>
                    )}
                  </div>
                </div>
                {!composerCollapsed &&
                  !!Object.keys(strategy.quantities).length && (
                    <div
                      className="strategy-assets"
                      aria-label="Actifs de la stratégie"
                    >
                      {Object.keys(strategy.quantities).map((id) => (
                        <button
                          key={id}
                          title="Retirer de la stratégie"
                          disabled={strategy.lockedAssetIds.includes(id)}
                          onClick={() => {
                            const quantities = { ...strategy.quantities };
                            delete quantities[id];
                            store.update({
                              ...strategy,
                              quantities,
                              lockedAssetIds: strategy.lockedAssetIds.filter(
                                (lockedId) => lockedId !== id,
                              ),
                            });
                          }}
                        >
                          {" "}
                          {assets.find((a) => a.id === id)?.name ?? id}{" "}
                          <span aria-hidden="true">×</span>
                          <span className="sr-only">
                            Retirer de la stratégie
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
              </>
            }
            assets={assets.filter((a) => a.id in strategy.quantities)}
            quantities={strategy.quantities}
            lockedAssetIds={strategy.lockedAssetIds}
            onToggleLock={(id) =>
              store.update({
                ...strategy,
                lockedAssetIds: strategy.lockedAssetIds.includes(id)
                  ? strategy.lockedAssetIds.filter((value) => value !== id)
                  : [...strategy.lockedAssetIds, id],
              })
            }
            onQuantity={(id, quantity) =>
              !strategy.lockedAssetIds.includes(id) &&
              store.update({
                ...strategy,
                quantities: { ...strategy.quantities, [id]: quantity },
              })
            }
          />
        </>
      )}
    </>
  );
}
