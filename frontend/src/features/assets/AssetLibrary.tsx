import { useLibrarySelection } from "../../lib/useLibrarySelection";
import { sectorInfo, currencyCountry } from "../../lib/sectors";
import {
  Fragment,
  memo,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link } from "react-router";
import { stockCountry } from "../../lib/countries";
import { Icon } from "../../components/Icon";
import { categories, date, number } from "../../lib/format";
import type { Asset, Category } from "../../lib/types";
import {
  favoriteLabel,
  isLibrary,
  type Library,
  favoriteRank,
  type Favorite,
  type Favorites,
} from "../../lib/favorites";
function searchKey(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("fr")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

export const AssetLibrary = memo(function AssetLibrary({
  assets,
  favorites,
  portfolioAssetIds,
  onToggleFavorite,
  category,
  selected,
  loading,
  showLoading,
  error,
  onPrepareAsset,
  onAdd,
  onRetry,
  onReveal,
  catalogue,
}: {
  assets: Asset[];
  category: Category | Library;
  favorites: Favorites;
  portfolioAssetIds: ReadonlySet<string>;
  onToggleFavorite: (id: string) => void;
  selected?: string;
  loading: boolean;
  showLoading: boolean;
  error: string;
  onPrepareAsset: (asset: Asset) => void;
  onAdd: () => void;
  onReveal: () => void;
  catalogue: boolean;
  onRetry: () => void;
}) {
  const [compact, setCompact] = useState(false);
  const [query, setQuery] = useState("");
  const list = useLibrarySelection<HTMLElement>(loading ? undefined : selected);
  const search = useRef<HTMLInputElement>(null);
  const prepareTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  useEffect(() => () => clearTimeout(prepareTimer.current), [category]);
  useEffect(() => {
    setQuery("");
    list.current?.scrollTo(0, 0);
  }, [category, list]);
  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (
        event.key === "/" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !document.querySelector("dialog[open]") &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) &&
        !target.isContentEditable
      ) {
        event.preventDefault();
        onReveal();
        requestAnimationFrame(() => search.current?.focus());
      }
    };
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, [onReveal]);
  const available = useMemo(() => {
    const matches = assets.filter((a) =>
      category === "portfolio"
        ? portfolioAssetIds.has(a.id)
        : category === "watchlist"
          ? favorites[a.id] === "silver"
          : a.category === category,
    );
    if (category === "bond")
      matches.sort(
        (a, b) =>
          (b.last_value ?? -Infinity) - (a.last_value ?? -Infinity) ||
          a.name.localeCompare(b.name),
      );
    else
      matches.sort(
        (a, b) => favoriteRank(favorites[b.id]) - favoriteRank(favorites[a.id]),
      );
    if (isLibrary(category))
      matches.sort(
        (a, b) =>
          categories.findIndex((c) => c.id === a.category) -
          categories.findIndex((c) => c.id === b.category),
      );
    return matches.map((asset) => ({
      asset,
      searchText: searchKey(
        `${asset.name} ${asset.id} ${asset.country_code ?? ""}`,
      ),
    }));
  }, [assets, category, favorites, portfolioAssetIds]);
  const filtered = useMemo(() => {
    const term = searchKey(query);
    return available
      .filter(({ searchText }) => searchText.includes(term))
      .map(({ asset }) => asset);
  }, [available, query]);
  return (
    <aside
      className="asset-library"
      role={catalogue ? "presentation" : undefined}
    >
      {catalogue && (
        <div className="catalogue-intro">
          <div>
            <span className="eyebrow">MARCHÉS</span>
            <h1>{categories.find((c) => c.id === category)?.name}</h1>
          </div>
          <button className="secondary-button" onClick={onRetry}>
            <Icon name="refresh" size={16} />
            Actualiser
          </button>
        </div>
      )}
      <div className="library-heading">
        <h2>
          {isLibrary(category)
            ? category === "portfolio"
              ? "Portfolio"
              : "Watchlist"
            : catalogue
              ? "Actifs"
              : categories.find((c) => c.id === category)?.name}
          <span>{available.length}</span>
        </h2>
        <button
          className={catalogue ? "primary-button" : "icon-button"}
          onClick={onAdd}
          aria-label="Ajouter une action"
          title="Ajouter une action"
        >
          <Icon name="plus" size={16} />
          {catalogue && "Ajouter une action"}
        </button>
      </div>
      {category === "portfolio" && selected && (
        <Link className="portfolio-overview-link" to="/markets/portfolio">
          Vue d’ensemble du Portfolio
        </Link>
      )}
      {catalogue && (
        <p className="muted">
          Choisissez un actif dans la bibliothèque pour consulter son
          historique.
        </p>
      )}
      <div className="library-tools">
        <label className="library-search">
          <Icon name="search" size={15} />
          <input
            ref={search}
            autoComplete="off"
            aria-label="Rechercher un actif local"
            placeholder="Rechercher un actif"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <kbd>/</kbd>
        </label>
        {catalogue && (
          <div
            className="range-buttons catalogue-layout"
            role="group"
            aria-label="Affichage des actifs"
          >
            <button aria-pressed={!compact} onClick={() => setCompact(false)}>
              Grille
            </button>
            <button aria-pressed={compact} onClick={() => setCompact(true)}>
              Liste
            </button>
          </div>
        )}
      </div>
      <div className="list-heading">
        <span>ACTIF</span>
        <span>{category === "bond" ? "TAUX ACTUEL" : "DERNIER"}</span>
      </div>
      <nav
        ref={list}
        aria-label="Actifs"
        className={catalogue && compact ? "asset-list compact" : "asset-list"}
      >
        {filtered.map((a, index) => (
          <Fragment key={a.id}>
            {isLibrary(category) &&
              index > 0 &&
              filtered[index - 1].category !== a.category && (
                <div className="asset-category-divider" role="separator" />
              )}
            <AssetItem
              a={a}
              category={category}
              selected={selected === a.id}
              catalogue={catalogue}
              compact={compact}
              favorite={favorites[a.id]}
              onToggleFavorite={onToggleFavorite}
              onPrepareAsset={onPrepareAsset}
              prepareTimer={prepareTimer}
            />
          </Fragment>
        ))}
        {showLoading && (
          <div className="library-empty" role="status">
            <span className="spinner" />
            Chargement…
          </div>
        )}
        {error && (
          <div className="library-empty error" role="alert">
            {error}
            <button onClick={onRetry} className="secondary-button">
              Réessayer
            </button>
          </div>
        )}
        {!loading && !error && !filtered.length && (
          <div className="library-empty">
            <Icon name={category === "stock" ? "stock" : "search"} size={28} />
            {query.trim() ? (
              <strong>Aucun résultat</strong>
            ) : (
              <p>
                {isLibrary(category)
                  ? category === "portfolio"
                    ? "Une étoile or indique un actif détenu."
                    : "Une étoile argent place un actif dans votre watchlist."
                  : category === "stock"
                    ? "Ajoutez les actions que vous souhaitez suivre."
                    : "Lancez le worker pour importer les historiques."}
              </p>
            )}
            {category === "stock" && !query.trim() && (
              <button className="secondary-button" onClick={onAdd}>
                <Icon name="plus" size={14} />
                Ajouter une action
              </button>
            )}
          </div>
        )}
      </nav>
    </aside>
  );
});

const AssetItem = memo(function AssetItem({
  a,
  category,
  selected,
  catalogue,
  compact,
  favorite,
  onToggleFavorite,
  onPrepareAsset,
  prepareTimer,
}: {
  a: Asset;
  category: Category | Library;
  selected: boolean;
  catalogue: boolean;
  compact: boolean;
  favorite?: Favorite;
  onToggleFavorite: (id: string) => void;
  onPrepareAsset: (asset: Asset) => void;
  prepareTimer: RefObject<ReturnType<typeof setTimeout> | undefined>;
}) {
  const sector =
    a.category === "stock" && a.sector ? sectorInfo(a.sector) : undefined;
  return (
    <div className="asset-list-item">
      <Link
        title={
          a.category === "bond"
            ? `${a.name} · dernier taux disponible au ${date(a.last_date)}`
            : a.name
        }
        to={`/assets/${a.id}${isLibrary(category) ? `?library=${category}` : ""}`}
        aria-current={selected ? "page" : undefined}
        onPointerEnter={(event) => {
          if (event.pointerType === "touch") return;
          clearTimeout(prepareTimer.current);
          prepareTimer.current = setTimeout(() => onPrepareAsset(a), 80);
        }}
        onPointerLeave={() => clearTimeout(prepareTimer.current)}
        onPointerDown={() => onPrepareAsset(a)}
        onFocus={() => onPrepareAsset(a)}
      >
        <span
          className={`list-symbol ${a.category}`}
          style={
            sector
              ? {
                  borderColor: sector.color,
                  background: `${sector.color}22`,
                  color: sector.color,
                }
              : undefined
          }
          title={sector ? sector.name : undefined}
        >
          {a.country_code ??
            (a.id.startsWith("yf-")
              ? a.id.slice(3).split("-")[0].slice(0, 3).toUpperCase()
              : a.name.slice(0, 2))}
        </span>
        <span className="list-name">
          <strong>
            {a.name}
            {a.category === "stock" && !!a.is_dividend && (
              <span
                className="dividend-list-badge"
                title="Dividendes : moyenne supérieure à 4 % sur les trois dernières années civiles complètes disponibles (versements bruts rapportés aux cours précédant les détachements)"
                aria-label="Action à dividende"
              >
                D
              </span>
            )}
          </strong>
          <small>
            {a.id.startsWith("yf-")
              ? a.id.slice(3).toUpperCase()
              : a.metric === "yield"
                ? "Souverain · %"
                : a.unit}
            {a.category === "stock" && ` · ${stockCountry(a)}`}
            {a.category === "currency" && ` · ${currencyCountry(a.id)}`}
          </small>
        </span>
        <span className="list-value">
          {a.category === "bond"
            ? `${number(a.last_value)} %`
            : number(a.last_value, a.last_value < 1 ? 3 : 2)}
          {catalogue && (
            <small>
              {a.metric === "yield" ? "Taux" : a.unit} · {date(a.last_date)}
            </small>
          )}
        </span>
        {catalogue && !compact && (
          <span className="card-history">
            <span>Depuis le {date(a.first_date)}</span>
            <span>
              {number(a.points, 0)} {a.points === 1 ? "relevé" : "relevés"}
            </span>
          </span>
        )}
      </Link>
      <button
        className={`favorite-button ${favorite ? `is-favorite ${favorite}` : ""}`}
        aria-label={favoriteLabel(favorite, a.name)}
        title={favoriteLabel(favorite, a.name)}
        aria-pressed={!!favorite}
        onClick={() => onToggleFavorite(a.id)}
      >
        <Icon name="star" size={15} />
      </button>
    </div>
  );
});
