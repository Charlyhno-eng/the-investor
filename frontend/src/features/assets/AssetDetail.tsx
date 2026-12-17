import { sectorInfo, currencyCountry } from "../../lib/sectors";
import { lazy, Suspense, useMemo, useState } from "react";
import { HistoryChart } from "../../components/HistoryChart";
import { Icon } from "../../components/Icon";
import { TabList, TabPanel } from "../../components/Tabs";
import {
  categories,
  changeTone,
  date,
  number,
  percent,
} from "../../lib/format";
import type { Asset, Point } from "../../lib/types";
import { Tooltip } from "../../components/Tooltip";
import { useAssetHistory, useDividends } from "./assetData";
import { useLoadingIndicator } from "../../lib/useLoadingIndicator";
import { stockCountry } from "../../lib/countries";
import { BitcoinComparison } from "./BitcoinComparison";
import { MarketComparison } from "./MarketComparison";
import { favoriteLabel, type Favorite } from "../../lib/favorites";
const CompanyDescription = lazy(() =>
  import("./CompanyDescription").then(({ CompanyDescription }) => ({
    default: CompanyDescription,
  })),
);
const VolatilityPanel = lazy(() =>
  import("../volatility/VolatilityPanel").then(({ VolatilityPanel }) => ({
    default: VolatilityPanel,
  })),
);
const MomentumPanel = lazy(() =>
  import("../momentum/MomentumPanel").then(({ MomentumPanel }) => ({
    default: MomentumPanel,
  })),
);
const EtfCorrelationPanel = lazy(() =>
  import("./EtfCorrelationPanel").then(({ EtfCorrelationPanel }) => ({
    default: EtfCorrelationPanel,
  })),
);
const ReversionPanel = lazy(() =>
  import("../reversion/ReversionPanel").then(({ ReversionPanel }) => ({
    default: ReversionPanel,
  })),
);
const PredictionPanel = lazy(() =>
  import("../prediction/PredictionPanel").then(({ PredictionPanel }) => ({
    default: PredictionPanel,
  })),
);
const emptyHistory: Point[] = [];

function PeriodRange({
  points,
  start,
  unit,
}: {
  points: Point[];
  start: Point;
  unit: string;
}) {
  const { low, high } = useMemo(() => {
    let low = start,
      high = start;
    for (const point of points) {
      if (point.time < start.time) continue;
      if (point.value < low.value) low = point;
      if (point.value > high.value) high = point;
    }
    return { low, high };
  }, [points, start]);
  const last = points.at(-1)!;
  const spread = high.value - low.value;
  const digits = Math.abs(low.value) < 1 ? 4 : 2;
  return (
    <section className="period-range" aria-label="Extrêmes de la période">
      <div>
        Plus bas{" "}
        <strong>
          {number(low.value, digits)} {unit}
        </strong>
        <time dateTime={low.time}>{date(low.time)}</time>
      </div>
      <div className="range-scale">
        <span>Dernière valeur · {date(last.time)}</span>
        <div aria-hidden="true">
          {spread > 0 && (
            <i
              style={{ left: `${(100 * (last.value - low.value)) / spread}%` }}
            />
          )}
        </div>
      </div>
      <div>
        Plus haut{" "}
        <strong>
          {number(high.value, digits)} {unit}
        </strong>
        <time dateTime={high.time}>{date(high.time)}</time>
      </div>
    </section>
  );
}

export function AssetDetail({
  asset,
  assets,
  favorite,
  onToggleFavorite,
  onRemove,
}: {
  asset: Asset;
  assets: Asset[];
  favorite?: Favorite;
  onToggleFavorite: () => void;
  onRemove: () => void;
}) {
  const { data, error } = useAssetHistory(asset);
  const loading = !data && !error;
  const showLoading = useLoadingIndicator(loading);
  const points = data ?? emptyHistory;
  const [range, setRange] = useState(5),
    [tab, setTab] = useState("chart");
  const distributes = asset.category === "stock" || asset.category === "etf";
  const dividends = useDividends(asset);
  const showDividendLoading = useLoadingIndicator(
    asset.category === "stock" && !dividends.data && !dividends.error,
  );
  const [compareMarket, setCompareMarket] = useState(false);
  const isCurrency = asset.category === "currency";
  const supportsComparison =
    asset.category !== "bond" && asset.metric !== "yield";
  const supportsRegression = ["stock", "crypto", "etf", "currency"].includes(
    asset.category,
  );
  const supportsMomentum = ["stock", "crypto", "etf"].includes(asset.category);
  const supportsPrediction =
    asset.category === "stock" || asset.category === "crypto";
  const tabs: [string, string, string][] = [
    ["chart", "Vue du marché", "stock"],
  ];
  if (asset.category === "stock")
    tabs.push(["description", "Description", "info"]);
  if (asset.category === "crypto")
    tabs.push(["bitcoin", "Face au Bitcoin", "crypto"]);
  if (supportsRegression) tabs.push(["reversion", "Régression", "regression"]);
  if (supportsMomentum) tabs.push(["momentum", "Momentum", "stock"]);
  if (supportsPrediction) tabs.push(["prediction", "Prédiction", "prediction"]);
  if (supportsComparison && !isCurrency)
    tabs.push(
      asset.category === "etf"
        ? ["correlation", "Corrélations", "correlation"]
        : ["volatility", "Frontières d’efficience", "frontier"],
    );
  const category = categories.find((c) => c.id === asset.category)!;
  const cutoff = new Date(`${asset.last_date}T00:00:00Z`);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - range);
  const cutoffDate = cutoff.toISOString().slice(0, 10);
  const start = useMemo(
    () => points.find((point) => point.time >= cutoffDate),
    [points, cutoffDate],
  );
  const last = points.at(-1);
  const lastValue = last?.value ?? asset.last_value;
  const difference =
    !start || start === last
      ? null
      : asset.metric === "yield"
        ? lastValue - start.value
        : start.value > 0
          ? lastValue / start.value - 1
          : null;
  const fullHistory = points.length > 0 && points[0].time > cutoffDate;
  return (
    <div className="asset-detail">
      <header className="asset-heading">
        <div className="asset-title">
          <span className={`asset-emblem ${asset.category}`}>
            <Icon name={category.icon} size={24} />
          </span>
          <div>
            <h1>
              {asset.name}{" "}
              <button
                className={`favorite-button detail-favorite ${favorite ? `is-favorite ${favorite}` : ""}`}
                aria-label={favoriteLabel(favorite)}
                aria-pressed={!!favorite}
                onClick={onToggleFavorite}
              >
                <Icon name="star" size={20} />
              </button>
              <button
                className="favorite-button detail-remove"
                aria-label={`Retirer ${asset.name} de la liste`}
                title="Retirer cet actif de la liste"
                onClick={() => {
                  if (
                    window.confirm(
                      `Retirer « ${asset.name} » de la liste ? Son historique sera conservé.`,
                    )
                  )
                    onRemove();
                }}
              >
                <Icon name="minus" size={20} />
              </button>
            </h1>
            <span className="asset-subtitle">
              {asset.source === "nbg"
                ? "GEL / USD"
                : asset.id.startsWith("yf-")
                  ? asset.id.slice(3).toUpperCase()
                  : (asset.country_code ?? asset.unit)}
              {asset.category === "stock" && (
                <>
                  <i />
                  {stockCountry(asset)}
                </>
              )}
              {asset.category === "currency" && (
                <>
                  <i />
                  {currencyCountry(asset.id)}
                </>
              )}
              <i />{" "}
              {asset.metric === "yield"
                ? `Référence souveraine ${asset.benchmark_years ?? 10} ans`
                : asset.frequency === "monthly"
                  ? "Prix & indices mensuels"
                  : asset.source === "nbg"
                    ? "Taux officiel quotidien"
                    : asset.category === "commodity"
                      ? "Clôture quotidienne · contrat à terme"
                      : distributes && tab === "chart"
                        ? "Clôture ajustée · dividendes réinvestis"
                        : "Clôture quotidienne"}
            </span>
          </div>
        </div>
        {asset.category === "stock" && asset.sector && (
          <span
            className="sector-badge"
            style={{
              color: sectorInfo(asset.sector).color,
              borderColor: sectorInfo(asset.sector).color,
              background: `${sectorInfo(asset.sector).color}18`,
            }}
          >
            {sectorInfo(asset.sector).name}
          </span>
        )}
      </header>
      <TabList
        id="asset"
        value={tab}
        onChange={setTab}
        tabs={tabs}
        label="Vue de l’actif"
      />
      <TabPanel id="asset" value={tab}>
        {tab === "bitcoin" && <BitcoinComparison asset={asset} />}
        <Suspense key={tab} fallback={null}>
          {tab === "description" && asset.category === "stock" && (
            <CompanyDescription key={asset.id} asset={asset} assets={assets} />
          )}
          {supportsPrediction &&
            tab === "prediction" &&
            (loading ? (
              <div
                className="chart-placeholder"
                role={showLoading ? "status" : undefined}
              >
                {showLoading && "Chargement de l’historique"}
              </div>
            ) : error ? (
              <p className="error" role="alert">
                {error}
              </p>
            ) : (
              <PredictionPanel key={asset.id} asset={asset} points={points} />
            ))}
          {tab === "volatility" && (
            <VolatilityPanel key={asset.id} asset={asset} />
          )}
          {tab === "correlation" && asset.category === "etf" && (
            <EtfCorrelationPanel key={asset.id} asset={asset} assets={assets} />
          )}
          {supportsMomentum && tab === "momentum" && (
            <MomentumPanel key={asset.id} asset={asset} assets={assets} />
          )}
          {supportsRegression &&
            tab === "reversion" &&
            (loading ? (
              <div
                className="chart-placeholder"
                role={showLoading ? "status" : undefined}
              >
                {showLoading && "Chargement de l’historique"}
              </div>
            ) : error ? (
              <p className="error" role="alert">
                {error}
              </p>
            ) : points.length ? (
              <ReversionPanel key={asset.id} asset={asset} points={points} />
            ) : (
              <div className="chart-placeholder">Aucune observation.</div>
            ))}
        </Suspense>
        {tab === "chart" && (
          <section className="chart-panel">
            <div className="quote-row">
              <div>
                {asset.category === "bond" && (
                  <div className="yield-caption">
                    Rendement actuel annualisé{" "}
                    <Tooltip label="Rendement et coupon">
                      Dernier taux souverain disponible, au{" "}
                      {date(asset.last_date)}. Cette série de référence ne
                      fournit pas le coupon d’une émission précise. Le coupon
                      est l’intérêt contractuel du titre ; le rendement dépend
                      aussi de son prix.
                    </Tooltip>
                  </div>
                )}
                <div className="quote">
                  <strong>{number(lastValue, lastValue < 1 ? 4 : 2)}</strong>
                  <span>{asset.unit}</span>
                </div>
                <div
                  className={`quote-change ${changeTone(difference === null ? null : difference * (asset.metric === "yield" ? 1 : 100))}`}
                >
                  {difference == null
                    ? "—"
                    : asset.metric === "yield"
                      ? `${number(difference, 2, true)} pp`
                      : percent(difference, true)}
                  {difference !== null && (
                    <span>
                      sur{" "}
                      {fullHistory
                        ? "la période complète"
                        : `${range} an${range > 1 ? "s" : ""}`}
                    </span>
                  )}
                </div>
              </div>
              {asset.category === "stock" && !compareMarket && (
                <div className="dividend-legend">
                  <span className="dividend-dot">D</span>
                  {dividends.error
                    ? "Dividendes indisponibles"
                    : !dividends.data
                      ? showDividendLoading
                        ? "Chargement…"
                        : null
                      : !dividends.data.coverage
                        ? "Dividendes en attente"
                        : !dividends.data.events.length
                          ? "Aucun dividende enregistré"
                          : "Dividendes"}
                  <Tooltip label="Repères de dividendes">
                    {dividends.error ||
                      "Survolez ou touchez un repère D : date de détachement et dividende brut en pourcentage de la clôture de la séance précédente, hors ajustement des dividendes. Pourcentage par versement, non annualisé. Ces repères sont informatifs et n’ajoutent aucun versement à la courbe. Un pourcentage absent attend la prochaine actualisation."}
                  </Tooltip>
                </div>
              )}
              <div className="market-chart-actions">
                <div
                  className="range-buttons"
                  role="group"
                  aria-label="Période affichée"
                >
                  {[1, 5, 10].map((y) => (
                    <button
                      key={y}
                      onClick={() => setRange(y)}
                      aria-pressed={range === y}
                    >
                      {`${y}A`}
                    </button>
                  ))}
                </div>
                {supportsComparison && (
                  <button
                    className="secondary-button"
                    aria-pressed={compareMarket}
                    onClick={() => setCompareMarket((v) => !v)}
                  >
                    {compareMarket
                      ? "Revenir au prix"
                      : isCurrency
                        ? "Comparer à l’euro"
                        : "Comparer au S&P 500"}
                  </button>
                )}
              </div>
            </div>
            {supportsComparison &&
            compareMarket &&
            !loading &&
            !error &&
            points.length ? (
              <MarketComparison
                asset={asset}
                start={cutoffDate}
                end={asset.last_date}
              />
            ) : loading ? (
              <div
                className="chart-placeholder"
                role={showLoading ? "status" : undefined}
              >
                {showLoading && (
                  <>
                    <span className="spinner" />
                    Chargement de l’historique
                  </>
                )}
              </div>
            ) : error ? (
              <div className="chart-placeholder error" role="alert">
                {error}
              </div>
            ) : points.length ? (
              <HistoryChart
                points={points}
                range={range}
                dividends={dividends.data?.events}
              />
            ) : (
              <div className="chart-placeholder">Aucune observation.</div>
            )}
            {!compareMarket && !error && start && start !== last && (
              <PeriodRange start={start} points={points} unit={asset.unit} />
            )}
          </section>
        )}
      </TabPanel>
    </div>
  );
}
