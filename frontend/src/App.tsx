import type { Scenario } from "./features/simulation/SimulationPanel";
import { useStrategies } from "./features/portfolio/useStrategies";
import { WatchlistPanel } from "./features/portfolio/WatchlistPanel";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { Icon } from "./components/Icon";
import { AssetLibrary } from "./features/assets/AssetLibrary";
import { prepareAssetData } from "./features/assets/assetData";
import { api } from "./lib/api";
import { categories } from "./lib/format";
import type { Asset, Category } from "./lib/types";
import { useLoadingIndicator } from "./lib/useLoadingIndicator";
import {
  readFavorites,
  isLibrary,
  type Library,
  type Favorites,
} from "./lib/favorites";
import { PortfolioPanel } from "./features/portfolio/PortfolioPanel";
import { usePortfolioJournal } from "./features/portfolio/usePortfolioJournal";
const loadAssetDetail = () => import("./features/assets/AssetDetail");
const AssetDetail = lazy(() =>
  loadAssetDetail().then(({ AssetDetail }) => ({ default: AssetDetail })),
);

function prepareAsset(asset: Asset) {
  prepareAssetData(asset);
  void loadAssetDetail().catch(() => undefined);
}
const ImportDialog = lazy(() =>
  import("./features/assets/ImportDialog").then(({ ImportDialog }) => ({
    default: ImportDialog,
  })),
);
const SimulationPanel = lazy(() =>
  import("./features/simulation/SimulationPanel").then(
    ({ SimulationPanel }) => ({ default: SimulationPanel }),
  ),
);
const loadStrategies = () => import("./features/portfolio/Strategies");
const StrategyLibrary = lazy(() =>
  loadStrategies().then(({ StrategyLibrary }) => ({
    default: StrategyLibrary,
  })),
);
const StrategyWorkspace = lazy(() =>
  loadStrategies().then(({ StrategyWorkspace }) => ({
    default: StrategyWorkspace,
  })),
);

type Workspace = Category | Library | "strategy" | "simulation";

export function App() {
  const strategies = useStrategies();
  const [simulationScenarios, setSimulationScenarios] = useState<Scenario[]>(
    [],
  );
  const [simulationScenario, setSimulationScenario] = useState("covid");
  const [simulationError, setSimulationError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    api<Scenario[]>("/simulation/scenarios", { signal: controller.signal })
      .then((scenarios) => {
        if (controller.signal.aborted) return;
        setSimulationScenarios(scenarios);
        setSimulationScenario((current) =>
          scenarios.some(({ id }) => id === current)
            ? current
            : (scenarios[0]?.id ?? current),
        );
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) setSimulationError(e.message);
      });
    return () => controller.abort();
  }, []);
  const { id: requestedId, categoryId } = useParams();
  const id = requestedId === "yf-ese.pa" ? "yf-psp5.pa" : requestedId;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const library = searchParams.get("library");
  const [assets, setAssets] = useState<Asset[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const showLoading = useLoadingIndicator(loading);
  const [adding, setAdding] = useState(false);
  const [revision, setRevision] = useState(0);
  const [favorites, setFavorites] = useState<Favorites>(readFavorites);
  const [removedAssets, setRemovedAssets] = useState<string[]>(() => {
    try {
      const saved: unknown = JSON.parse(
        localStorage.getItem("investor-removed-assets") ?? "[]",
      );
      return Array.isArray(saved)
        ? saved.filter((id): id is string => typeof id === "string")
        : [];
    } catch {
      return [];
    }
  });
  function removeAsset(id: string) {
    const next = [...removedAssets, id];
    setRemovedAssets(next);
    try {
      localStorage.setItem("investor-removed-assets", JSON.stringify(next));
      setFavoriteError("");
    } catch {
      setFavoriteError(
        "Le retrait reste effectif dans cette session, mais son enregistrement local a échoué.",
      );
    }
    navigate(`/markets/${category}`);
  }
  const visibleAssets = useMemo(() => {
    const removed = new Set(removedAssets);
    return assets.filter((asset) => !removed.has(asset.id));
  }, [assets, removedAssets]);
  const {
    journal,
    quantityError,
    updateQuantity,
    recordTrade,
    recordAverageCost,
  } = usePortfolioJournal();
  const { quantities } = journal;
  const { held, watched, tracked, counts } = useMemo(() => {
    const held: Asset[] = [];
    const watched: Asset[] = [];
    const tracked: Asset[] = [];
    const counts = new Map<Category, number>();
    const visibleIds = new Set(visibleAssets.map((asset) => asset.id));
    for (const asset of assets) {
      const visible = visibleIds.has(asset.id);
      if (visible)
        counts.set(asset.category, (counts.get(asset.category) ?? 0) + 1);
      const favorite = visible ? favorites[asset.id] : undefined;
      const isHeld = favorite === "gold" || (quantities[asset.id] ?? 0) > 0;
      if (isHeld) held.push(asset);
      if (favorite === "silver") watched.push(asset);
      if (isHeld || favorite === "silver") tracked.push(asset);
    }
    held.sort(
      (a, b) =>
        categories.findIndex((c) => c.id === a.category) -
        categories.findIndex((c) => c.id === b.category),
    );
    return { held, watched, tracked, counts };
  }, [assets, visibleAssets, favorites, quantities]);
  const portfolioAssetIds = useMemo(
    () => new Set(held.map((asset) => asset.id)),
    [held],
  );
  const portfolioCatalogue = useMemo(
    () =>
      assets.filter(
        (asset) =>
          !removedAssets.includes(asset.id) || portfolioAssetIds.has(asset.id),
      ),
    [assets, removedAssets, portfolioAssetIds],
  );
  const missingPositions = useMemo(() => {
    const known = new Set(assets.map((asset) => asset.id));
    return Object.entries(quantities)
      .filter(([id, quantity]) => quantity > 0 && !known.has(id))
      .map(([id]) => id);
  }, [assets, quantities]);
  const [favoriteError, setFavoriteError] = useState("");
  const toggleFavorite = useCallback(
    (id: string) => {
      const next = { ...favorites };
      if (next[id] === "silver") delete next[id];
      else next[id] = next[id] === "gold" ? "silver" : "gold";
      setFavorites(next);
      try {
        localStorage.setItem("investor-favorites", JSON.stringify(next));
        setFavoriteError("");
      } catch {
        setFavoriteError(
          "Les favoris restent disponibles dans cette session, mais leur enregistrement local a échoué.",
        );
      }
    },
    [favorites],
  );
  const refresh = useCallback(() => setRevision((v) => v + 1), []);
  const imported = useCallback((assetId: string) => {
    setRemovedAssets((current) => {
      const next = current.filter((id) => id !== assetId);
      try {
        localStorage.setItem("investor-removed-assets", JSON.stringify(next));
      } catch {
        setFavoriteError(
          "L’action est restaurée pour cette session, mais son enregistrement local a échoué.",
        );
      }
      return next;
    });
    setRevision((v) => v + 1);
  }, []);
  const close = useCallback(() => setAdding(false), []);
  const open = useCallback(() => setAdding(true), []);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    api<Asset[]>("/assets", { signal: controller.signal })
      .then((next) => {
        if (controller.signal.aborted) return;
        setAssets((current) =>
          JSON.stringify(current) === JSON.stringify(next) ? current : next,
        );
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision]);
  // Poll only the local catalogue so queued imports appear after the dialog is closed.
  useEffect(() => {
    const interval = setInterval(refresh, 15000);
    return () => clearInterval(interval);
  }, [refresh]);
  const selected = (
    library === "portfolio" ? portfolioCatalogue : visibleAssets
  ).find((a) => a.id === id);
  useEffect(() => {
    if (selected) prepareAsset(selected);
  }, [selected]);
  const market = categories.find((category) => category.id === categoryId);
  let category: Workspace = "portfolio";
  if (id)
    category = isLibrary(library) ? library : (selected?.category ?? "stock");
  else if (
    categoryId === "strategy" ||
    categoryId === "simulation" ||
    isLibrary(categoryId)
  )
    category = categoryId;
  else if (market) category = market.id;

  function choose(value: Workspace) {
    navigate(`/markets/${value}`);
  }
  return (
    <div className="app-shell">
      <header className="app-header">
        <Link to="/" className="brand">
          <img
            className="brand-mark"
            src="/logo.svg"
            alt=""
            width="32"
            height="32"
          />
          the investor<span className="brand-period">.</span>
        </Link>
      </header>
      <div className="app-body">
        <nav className="category-rail" aria-label="Catégories d’actifs">
          {(["portfolio", "watchlist"] as const).map((view) => (
            <button
              key={view}
              aria-label={view === "portfolio" ? "Portfolio" : "Watchlist"}
              className={category === view ? "active" : ""}
              onClick={() => choose(view)}
              aria-pressed={category === view}
              title={view === "portfolio" ? "Portfolio" : "Watchlist"}
            >
              <Icon name={view === "portfolio" ? "layers" : "star"} size={21} />
              <span>{view === "portfolio" ? "Portfolio" : "Watchlist"}</span>
              <span className="rail-count">
                {view === "portfolio" ? held.length : watched.length}
              </span>
            </button>
          ))}
          <div className="rail-divider" role="separator" />
          <button
            aria-label="Stratégie"
            title="Stratégie"
            className={category === "strategy" ? "active" : ""}
            aria-pressed={category === "strategy"}
            onClick={() => choose("strategy")}
          >
            <Icon name="analysis" size={21} />
            <span>Stratégie</span>
            <span className="rail-count">
              {strategies.strategies.length + 1}
            </span>
          </button>
          <button
            aria-label="Simulation"
            title="Simulation"
            className={category === "simulation" ? "active" : ""}
            aria-pressed={category === "simulation"}
            onClick={() => choose("simulation")}
          >
            <Icon name="simulation" size={21} />
            <span>Simulation</span>
          </button>
          <div className="rail-divider" role="separator" />
          {categories.map((c) => (
            <button
              key={c.id}
              aria-label={c.name}
              className={category === c.id ? "active" : ""}
              onClick={() => choose(c.id)}
              aria-pressed={category === c.id}
              title={c.name}
            >
              <Icon name={c.icon} size={21} />
              <span>{c.short}</span>
              <span className="rail-count">{counts.get(c.id) ?? 0}</span>
            </button>
          ))}
        </nav>
        {category === "simulation" ? (
          <aside className="asset-library simulation-intro">
            {simulationError && (
              <p role="alert" className="error">
                {simulationError}
              </p>
            )}
            <div className="simulation-scenario-list">
              {simulationScenarios.map((scenario) => (
                <button
                  key={scenario.id}
                  className={
                    simulationScenario === scenario.id ? "selected" : ""
                  }
                  aria-pressed={simulationScenario === scenario.id}
                  onClick={() => setSimulationScenario(scenario.id)}
                >
                  <small>
                    {scenario.tone === "positive" ? "REPRISE" : "STRESS"} ·{" "}
                    {scenario.start}
                  </small>
                  <strong>{scenario.name}</strong>
                  <span>{scenario.description}</span>
                </button>
              ))}
            </div>
          </aside>
        ) : category === "strategy" ? (
          <Suspense fallback={null}>
            <StrategyLibrary store={strategies} />
          </Suspense>
        ) : (
          <AssetLibrary
            favorites={favorites}
            portfolioAssetIds={portfolioAssetIds}
            onToggleFavorite={toggleFavorite}
            assets={
              category === "portfolio" ? portfolioCatalogue : visibleAssets
            }
            category={category}
            selected={id}
            loading={loading}
            showLoading={showLoading}
            error={error}
            onPrepareAsset={prepareAsset}
            onAdd={open}
            onRetry={refresh}
          />
        )}
        <main className="main-workspace">
          {(favoriteError || quantityError) && (
            <p role="alert" className="error">
              {favoriteError || quantityError}
            </p>
          )}
          {category === "simulation" ? (
            <Suspense key="SimulationPanel" fallback={null}>
              <SimulationPanel
                strategies={strategies.strategies}
                key={simulationScenario}
                watchlistIds={watched.map((a) => a.id)}
                scenarios={simulationScenarios}
                scenario={simulationScenario}
                assets={portfolioCatalogue}
                portfolioIds={[...portfolioAssetIds]}
                quantities={quantities}
              />
            </Suspense>
          ) : category === "strategy" && !selected ? (
            <Suspense key="StrategyWorkspace" fallback={null}>
              <StrategyWorkspace
                store={strategies}
                eligibleAssetIds={tracked.map((a) => a.id)}
                assets={visibleAssets}
                onImport={open}
              />
            </Suspense>
          ) : selected ? (
            <Suspense key="AssetDetail" fallback={null}>
              <AssetDetail
                key={selected.id}
                asset={selected}
                assets={visibleAssets}
                favorite={favorites[selected.id]}
                onToggleFavorite={() => toggleFavorite(selected.id)}
                onRemove={() => removeAsset(selected.id)}
              />
            </Suspense>
          ) : !id && category === "watchlist" ? (
            <WatchlistPanel assets={watched} />
          ) : !id && category === "portfolio" ? (
            <PortfolioPanel
              validationAssets={visibleAssets}
              assets={held}
              quantities={quantities}
              onQuantity={updateQuantity}
              missingPositions={loading ? [] : missingPositions}
              journal={{
                state: journal,
                assets: portfolioCatalogue,
                recordTrade,
                recordAverageCost,
              }}
            />
          ) : (
            <div className="workspace-empty" aria-busy={loading}>
              <Icon name="layers" size={36} />
              <h1>
                {loading
                  ? showLoading
                    ? "Chargement des marchés…"
                    : null
                  : "Votre espace de recherche"}
              </h1>
              {!loading && !error && (
                <>
                  <p>
                    Choisissez un actif dans la bibliothèque pour consulter son
                    historique.
                  </p>
                  <button className="secondary-button" onClick={refresh}>
                    Actualiser
                  </button>
                </>
              )}
            </div>
          )}
        </main>
      </div>
      {adding && (
        <Suspense fallback={null}>
          <ImportDialog
            close={close}
            onImported={imported}
            removedAssets={removedAssets}
          />
        </Suspense>
      )}
    </div>
  );
}
