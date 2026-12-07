import { sectorInfo, currencyCountry } from "../../lib/sectors";
import { Fragment, memo, useEffect, useMemo, useRef, useState } from "react";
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
  onRetry: () => void;
}) {
  const [query, setQuery] = useState("");
  const list = useRef<HTMLElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const prepareTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  useEffect(() => () => clearTimeout(prepareTimer.current), [category]);
  useEffect(() => {
    setQuery("");
    list.current?.scrollTo(0, 0);
  }, [category]);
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
        search.current?.focus();
      }
    };
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);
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
  useEffect(() => {
    const viewport = list.current;
    const active = viewport?.querySelector('[aria-current="page"]');
    if (!viewport || !active) return;
    const frame = viewport.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    if (item.left < frame.left || item.right > frame.right)
      viewport.scrollLeft += item.left - frame.left;
    if (item.top < frame.top || item.bottom > frame.bottom)
      viewport.scrollTop += item.top - frame.top;
  }, [selected, loading, category]);

  return (
    <aside className="asset-library">
      <div className="library-heading">
        <h2>
          {isLibrary(category)
            ? category === "portfolio"
              ? "Portfolio"
              : "Watchlist"
            : categories.find((c) => c.id === category)?.name}
          <span>{available.length}</span>
        </h2>
        <button
          className="icon-button"
          onClick={onAdd}
          aria-label="Ajouter une action"
          title="Ajouter une action"
        >
          <Icon name="plus" size={16} />
        </button>
      </div>
      {category === "portfolio" && selected && (
        <Link className="portfolio-overview-link" to="/markets/portfolio">
          Vue d’ensemble du Portfolio
        </Link>
      )}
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
      <div className="list-heading">
        <span>ACTIF</span>
        <span>{category === "bond" ? "TAUX ACTUEL" : "DERNIER"}</span>
      </div>
      <nav ref={list} aria-label="Actifs" className="asset-list">
        {filtered.map((a, index) => (
          <Fragment key={a.id}>
            {isLibrary(category) &&
              index > 0 &&
              filtered[index - 1].category !== a.category && (
                <div className="asset-category-divider" role="separator" />
              )}
            <div className="asset-list-item">
              <Link
                title={
                  a.category === "bond"
                    ? `${a.name} · dernier taux disponible au ${date(a.last_date)}`
                    : a.name
                }
                to={`/assets/${a.id}${isLibrary(category) ? `?library=${category}` : ""}`}
                aria-current={selected === a.id ? "page" : undefined}
                onPointerEnter={(event) => {
                  if (event.pointerType === "touch") return;
                  clearTimeout(prepareTimer.current);
                  prepareTimer.current = setTimeout(
                    () => onPrepareAsset(a),
                    80,
                  );
                }}
                onPointerLeave={() => clearTimeout(prepareTimer.current)}
                onPointerDown={() => onPrepareAsset(a)}
                onFocus={() => onPrepareAsset(a)}
              >
                <span
                  className={`list-symbol ${a.category}`}
                  style={
                    a.category === "stock" && a.sector
                      ? {
                          borderColor: sectorInfo(a.sector).color,
                          background: `${sectorInfo(a.sector).color}22`,
                          color: sectorInfo(a.sector).color,
                        }
                      : undefined
                  }
                  title={
                    a.category === "stock" && a.sector
                      ? sectorInfo(a.sector).name
                      : undefined
                  }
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
                </span>
              </Link>
              <button
                className={`favorite-button ${favorites[a.id] ? `is-favorite ${favorites[a.id]}` : ""}`}
                aria-label={favoriteLabel(favorites[a.id], a.name)}
                title={favoriteLabel(favorites[a.id], a.name)}
                aria-pressed={!!favorites[a.id]}
                onClick={() => onToggleFavorite(a.id)}
              >
                <Icon name="star" size={15} />
              </button>
            </div>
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
