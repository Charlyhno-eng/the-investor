import { saveSetting } from "./lib/profile";
import { useLibrarySelection } from "./lib/useLibrarySelection";
import type { Scenario } from "./features/simulation/SimulationPanel";
import { builtIns, useStrategies } from "./features/portfolio/useStrategies";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { Icon } from "./components/Icon";
import { AssetLibrary } from "./features/assets/AssetLibrary";
import { prepareAssetData } from "./features/assets/assetData";
import { api, readJson } from "./lib/api";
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
const WatchlistPanel = lazy(() =>
  import("./features/portfolio/WatchlistPanel").then(({ WatchlistPanel }) => ({
    default: WatchlistPanel,
  })),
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
  const { id: requestedId, categoryId } = useParams();
  const [simulationScenarios, setSimulationScenarios] = useState<Scenario[]>(
    [],
  );
  const [simulationScenario, setSimulationScenario] = useState("covid");
  const [simulationError, setSimulationError] = useState("");
  useEffect(() => {
    if (categoryId !== "simulation" || simulationScenarios.length) return;
    setSimulationError("");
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
  }, [categoryId, simulationScenarios.length]);
  const id = requestedId === "yf-ese.pa" ? "yf-psp5.pa" : requestedId;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const library = searchParams.get("library");
  const catalogueTag = useRef<string | null>(null);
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
      saveSetting("investor-removed-assets", JSON.stringify(next));
      setFavoriteError("");
    } catch {
      setFavoriteError(
        "Le retrait reste effectif dans cette session, mais son enregistrement local a échoué.",
      );
    }
    navigate(`/markets/${category}`);
  }
  const removedIds = useMemo(() => new Set(removedAssets), [removedAssets]);
  const visibleAssets = useMemo(
    () => assets.filter((asset) => !removedIds.has(asset.id)),
    [assets, removedIds],
  );
  const {
    journal,
    quantityError,
    updateQuantity,
    recordTrade,
    recordAverageCost,
  } = usePortfolioJournal();
  const { quantities } = journal;
  const { held, watched, watchlistIds, eligibleAssetIds, counts } =
    useMemo(() => {
      const held: Asset[] = [];
      const watched: Asset[] = [];
      const watchlistIds: string[] = [];
      const eligibleAssetIds: string[] = [];
      const counts = new Map<Category, number>();
      for (const asset of assets) {
        const visible = !removedIds.has(asset.id);
        if (visible)
          counts.set(asset.category, (counts.get(asset.category) ?? 0) + 1);
        const favorite = visible ? favorites[asset.id] : undefined;
        const isHeld = favorite === "gold" || (quantities[asset.id] ?? 0) > 0;
        if (isHeld) held.push(asset);
        if (favorite === "silver") {
          watched.push(asset);
          watchlistIds.push(asset.id);
        }
        if (isHeld || favorite === "silver") eligibleAssetIds.push(asset.id);
      }
      held.sort(
        (a, b) =>
          categories.findIndex((c) => c.id === a.category) -
          categories.findIndex((c) => c.id === b.category),
      );
      return { held, watched, watchlistIds, eligibleAssetIds, counts };
    }, [assets, removedIds, favorites, quantities]);
  const portfolioAssetIds = useMemo(
    () => new Set(held.map((asset) => asset.id)),
    [held],
  );
  const portfolioCatalogue = useMemo(() => {
    if (!removedIds.size) return assets;
    return assets.filter(
      (asset) => !removedIds.has(asset.id) || portfolioAssetIds.has(asset.id),
    );
  }, [assets, removedIds, portfolioAssetIds]);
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
        saveSetting("investor-favorites", JSON.stringify(next));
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
        saveSetting("investor-removed-assets", JSON.stringify(next));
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
    let pending = false;
    async function readCatalogue() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const tag = catalogueTag.current;
        const response = await fetch("/api/assets", {
          signal: controller.signal,
          cache: "no-store",
          headers: tag ? { "If-None-Match": tag } : {},
        });
        if (controller.signal.aborted) return;
        if (tag && response.status === 304) {
          setError("");
          return;
        }
        const next = await readJson<Asset[]>(response);
        if (controller.signal.aborted) return;
        if (!Array.isArray(next)) throw new Error("Catalogue indisponible.");
        catalogueTag.current = response.headers.get("etag");
        setError("");
        setAssets(next);
      } catch (e) {
        if (!controller.signal.aborted) setError((e as Error).message);
      } finally {
        pending = false;
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void readCatalogue();
    const interval = setInterval(readCatalogue, 15000);
    document.addEventListener("visibilitychange", readCatalogue);
    return () => {
      controller.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", readCatalogue);
    };
  }, [revision]);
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

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [categoryId, id, library]);

  const [collapsed, setCollapsed] = useState<Workspace>();
  const catalogue = !id && !!market;
  const hidden = !catalogue && collapsed === category;
  const scenarioList = useLibrarySelection<HTMLDivElement>(
    category === "simulation" && simulationScenarios.length
      ? simulationScenario
      : undefined,
  );
  const revealLibrary = useCallback(() => setCollapsed(undefined), []);
  function choose(value: Workspace) {
    revealLibrary();
    navigate(`/markets/${value}`);
  }
  return (
    <div
      className={`app-shell${catalogue ? " catalogue" : ""}${hidden ? " library-closed" : ""}`}
    >
      <div className="navigation">
        <header className="app-header">
          <Link to="/" className="brand" aria-label="the investor.">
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
        <nav className="category-rail" aria-label="Catégories d’actifs">
          <span className="nav-label">Personnel</span>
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
          <span className="nav-label">Outils</span>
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
              {strategies.strategies.length + builtIns.length}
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
          <span className="nav-label">Marchés</span>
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
      </div>
      {!catalogue && (
        <button
          className="library-toggle"
          aria-label={hidden ? "Afficher le volet" : "Masquer le volet"}
          title={hidden ? "Afficher le volet" : "Masquer le volet"}
          aria-expanded={!hidden}
          aria-controls="library"
          onClick={() => setCollapsed(hidden ? undefined : category)}
        >
          <Icon name="sidebar" size={18} />
          <span>{hidden ? "Afficher" : "Masquer"} le volet</span>
        </button>
      )}
      <div id="library" hidden={hidden} role={catalogue ? "main" : undefined}>
        {category === "simulation" ? (
          <aside
            aria-label="Scénarios"
            className="asset-library simulation-intro"
          >
            {simulationError && (
              <p role="alert" className="error">
                {simulationError}
              </p>
            )}
            <div ref={scenarioList} className="simulation-scenario-list">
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
            onReveal={revealLibrary}
            catalogue={catalogue}
            onAdd={open}
            onRetry={refresh}
          />
        )}
      </div>
      <div className="main-workspace" role={catalogue ? undefined : "main"}>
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
              watchlistIds={watchlistIds}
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
              eligibleAssetIds={eligibleAssetIds}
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
          <Suspense key="WatchlistPanel" fallback={null}>
            <WatchlistPanel assets={watched} />
          </Suspense>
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
        ) : catalogue ? null : (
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
