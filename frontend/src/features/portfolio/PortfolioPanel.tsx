import { AttributionPanel } from "./AttributionPanel";
import { QuantPanel } from "./QuantPanel";
import { saveSetting } from "../../lib/profile";
import { useLoadingIndicator } from "../../lib/useLoadingIndicator";
import { Link } from "react-router";

import type { JournalControls } from "./PortfolioTracker";
import {
  readBankAccounts,
  bankAccountsKey,
  type BankAccount,
} from "./bankAccounts";
import { PortfolioPrediction } from "./PortfolioPrediction";
import { PositionsTable } from "./PositionsTable";

import type { Quantities } from "./quantities";
import type { PortfolioResult as Result } from "./types";
import { sectorInfo } from "../../lib/sectors";
import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { post } from "../../lib/api";
import { money } from "../../lib/currency";
import { categories } from "../../lib/format";
import type { Asset } from "../../lib/types";
import { Icon } from "../../components/Icon";
import { TabList, TabPanel } from "../../components/Tabs";
import { AllocationChart } from "./AllocationChart";
import { legacyBrokerCash } from "./accountHistory";
import { today } from "./portfolioJournal";
import { PositionsHistory } from "./PositionsHistory";
import { valueJournal } from "./portfolioJournal";
import { usePortfolioValuation } from "./usePortfolioValuation";
const PortfolioTracker = lazy(() =>
  import("./PortfolioTracker").then(({ PortfolioTracker }) => ({
    default: PortfolioTracker,
  })),
);
const BankAccounts = lazy(() =>
  import("./BankAccounts").then(({ BankAccounts }) => ({
    default: BankAccounts,
  })),
);
const CorrelationPanel = lazy(() =>
  import("./CorrelationPanel").then(({ CorrelationPanel }) => ({
    default: CorrelationPanel,
  })),
);
const VolatilityPanel = lazy(() =>
  import("../volatility/VolatilityPanel").then(({ VolatilityPanel }) => ({
    default: VolatilityPanel,
  })),
);
const ValidationPanel = lazy(() =>
  import("./ValidationPanel").then(({ ValidationPanel }) => ({
    default: ValidationPanel,
  })),
);
const noLocks: string[] = [];
const analysisTabs = [
  ["prediction", "Projection du modèle", "prediction"],
  ["correlation", "Corrélations", "correlation"],
  ["volatility", "Frontières d’efficience", "frontier"],
  ["quant", "Risque et versements", "diversification"],
] as const;
const validationTabs = [
  ["validation-volatility", "Volatilité minimale", "shield"],
  ["validation-mean_reversion", "Retour à la moyenne", "mean-reversion"],
  ["validation-correlation", "Corrélation minimale", "diversification"],
  ["validation-risk_parity", "Parité de risque", "balance"],
  ["validation-momentum_rotation", "Rotation momentum", "analysis"],
] as const;

export function PortfolioPanel({
  assets,
  quantities,
  onQuantity,
  title = "Portfolio",
  simulation = false,
  positionsHeader,
  lockedAssetIds = noLocks,
  onToggleLock,
  missingPositions = [],
  validationAssets = assets,
  journal,
}: {
  lockedAssetIds?: string[];
  onToggleLock?: (id: string) => void;
  title?: string;
  simulation?: boolean;
  positionsHeader?: ReactNode;
  assets: Asset[];
  quantities: Quantities;
  onQuantity: (id: string, quantity: number) => void;
  missingPositions?: string[];
  validationAssets?: Asset[];
  journal?: JournalControls;
}) {
  const [tab, setTab] = useState("positions");
  const [cashEditor, setCashEditor] = useState<{
    target?: BankAccount | "broker";
    revision: number;
  }>();
  const [bankAccounts, setBankAccounts] = useState(readBankAccounts);
  const [method, setMethod] = useState<string>("validation-volatility");
  const [analysisTab, setAnalysisTab] = useState("prediction");
  const [bankError, setBankError] = useState("");
  const bankTotal = bankAccounts
    .filter(({ kind }) => kind !== "broker")
    .reduce((sum, account) => sum + account.balance, 0);
  function updateBankAccounts(accounts: BankAccount[]) {
    setBankAccounts(accounts);
    try {
      saveSetting(bankAccountsKey, JSON.stringify(accounts));
      setBankError("");
    } catch {
      setBankError(
        "Les comptes restent disponibles dans cette session, mais leur enregistrement local a échoué.",
      );
    }
  }

  const [positionsOpen, setPositionsOpen] = useState(false);
  const [allocationView, setAllocationView] = useState("assets");
  const [years, setYears] = useState(3);
  const [frontierYears, setFrontierYears] = useState(3);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const showLoading = useLoadingIndicator(loading);
  const [revision, setRevision] = useState(0);
  const [deviations, setDeviations] = useState<
    {
      id: string;
      z: number | null;
      start?: string;
      end?: string;
      reason?: string;
    }[]
  >([]);
  const [deviationError, setDeviationError] = useState("");
  const assetIds = useMemo(
    () => JSON.stringify(assets.map((a) => a.id)),
    [assets],
  );
  const historyRevision = useMemo(
    () =>
      JSON.stringify(
        assets.map((a) => [
          a.data_revision,
          a.last_date,
          a.last_value,
          a.points,
        ]),
      ),
    [assets],
  );
  const validationRevision = useMemo(
    () =>
      simulation
        ? JSON.stringify(
            validationAssets.map((a) => [
              a.id,
              a.data_revision,
              a.last_date,
              a.last_value,
              a.points,
            ]),
          )
        : "",
    [simulation, validationAssets],
  );
  useEffect(() => {
    if (tab !== "positions" || (!simulation && !positionsOpen)) return;
    const controller = new AbortController();
    setDeviationError("");
    setDeviations([]);
    post<{ positions: typeof deviations }>(
      "/portfolio/regression",
      { asset_ids: JSON.parse(assetIds) },
      controller.signal,
    )
      .then((data) => {
        if (!controller.signal.aborted) setDeviations(data.positions);
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) setDeviationError(e.message);
      });
    return () => controller.abort();
  }, [assetIds, historyRevision, tab, positionsOpen, simulation]);
  const holdings = useMemo(
    () =>
      JSON.stringify(
        assets
          .filter((a) => (quantities[a.id] ?? 0) > 0)
          .map((a) => ({ asset_id: a.id, quantity: quantities[a.id] })),
      ),
    [assets, quantities],
  );
  const analysisView = tab === "analysis" ? analysisTab : tab;
  const rotationHoldings = JSON.stringify(
    assets
      .filter(
        (asset) =>
          asset.category === "stock" &&
          asset.frequency === "daily" &&
          asset.metric === "price",
      )
      .map((asset) => ({ asset_id: asset.id })),
  );
  const includeCorrelation = analysisView === "correlation";
  const validationActive = tab === "validation";
  useEffect(() => {
    if (validationActive) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    setLoading(true);
    setError("");
    async function load() {
      try {
        const data = await post<Result | { status: "pending" }>(
          "/portfolio/analytics",
          {
            holdings: JSON.parse(holdings),
            years: includeCorrelation ? years : 3,
            include_benchmark: includeCorrelation,
            include_correlation: includeCorrelation,
          },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (data.status === "pending") {
          if (++attempts >= 60)
            throw new Error(
              "L’import des prix prend plus de temps que prévu. Réessayez dans un instant.",
            );
          timer = setTimeout(load, 2000);
        } else {
          setResult((current) =>
            JSON.stringify(current) === JSON.stringify(data) ? current : data,
          );
          setLoading(false);
        }
      } catch (e) {
        if (!controller.signal.aborted) {
          setError((e as Error).message);
          setLoading(false);
        }
      }
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [
    holdings,
    years,
    revision,
    historyRevision,
    includeCorrelation,
    validationActive,
  ]);
  const valuation = usePortfolioValuation(
    journal ? assets : [],
    quantities,
    result,
  );
  const hasJournal = Boolean(journal);
  const { displayPositions, total: titlesTotal } = valuation;
  const displayedResult = useMemo<Result | null>(() => {
    if (!hasJournal) return result;
    const pricedIds = new Set(displayPositions.map(({ id }) => id));
    return {
      status: "ready",
      currency: "EUR",
      positions: displayPositions,
      total: titlesTotal,
      excluded: (result?.excluded ?? []).filter(({ id }) => !pricedIds.has(id)),
      correlation: result?.correlation ?? null,
    };
  }, [hasJournal, displayPositions, titlesTotal, result]);
  const journalState = journal?.state;
  const costs = useMemo(
    () => (journalState ? valueJournal(journalState).remainingCost : undefined),
    [journalState],
  );
  const cashAccounts = bankAccounts.filter(({ kind }) => kind === "broker");
  const brokerCash = cashAccounts.length
    ? cashAccounts.reduce((sum, account) => sum + account.balance, 0)
    : journalState
      ? legacyBrokerCash(journalState, today())
      : undefined;
  const hasHoldings = Object.values(quantities).some(
    (quantity) => quantity > 0,
  );
  const titleValue =
    valuation.displayPositions.length || !hasHoldings
      ? valuation.total
      : undefined;
  const historyOpeningValue =
    valuation.unpriced === 0 || (!loading && result?.positions.length)
      ? titleValue
      : undefined;
  const partial =
    valuation.unpriced > 0 ||
    missingPositions.length > 0 ||
    brokerCash === undefined;
  const knownTotal = valuation.total + (brokerCash ?? 0) + bankTotal;
  const showKnownTotal =
    titleValue !== undefined ||
    brokerCash !== undefined ||
    bankAccounts.length > 0;
  const sectorPositions = useMemo(() => {
    if (allocationView !== "sectors" || !displayedResult) return [];
    const assetsById = new Map(assets.map((asset) => [asset.id, asset]));
    return Object.values(
      displayedResult.positions.reduce<
        Record<
          string,
          {
            id: string;
            name: string;
            color: string;
            value: number;
            weight: number;
          }
        >
      >((groups, position) => {
        const asset = assetsById.get(position.id);
        const info =
          asset?.category === "stock"
            ? sectorInfo(asset.sector)
            : {
                name:
                  categories.find((c) => c.id === asset?.category)?.name ??
                  "Autres actifs",
                color: "#8490a2",
              };
        const group = (groups[info.name] ??= {
          id: info.name,
          name: info.name,
          color: info.color,
          value: 0,
          weight: 0,
        });
        group.value += position.value;
        group.weight += position.weight;
        return groups;
      }, {}),
    );
  }, [allocationView, assets, displayedResult]);
  const positionTable = (
    <>
      {deviationError && (
        <p className="error" role="alert">
          Écarts à la régression indisponibles : {deviationError}
        </p>
      )}
      <PositionsTable
        assets={assets}
        result={displayedResult}
        deviations={deviations}
        quantities={quantities}
        onQuantity={onQuantity}
        lockedAssetIds={lockedAssetIds}
        onToggleLock={onToggleLock}
        simulation={simulation}
        costs={costs}
        onAverageCost={journal?.recordAverageCost}
      />
    </>
  );
  const tabs: (readonly [string, string, string])[] = [
    ["positions", "Positions", "layers"],
  ];
  if (journal)
    tabs.push(["attribution", "Attribution de performance", "analysis"]);
  if (journal) tabs.push(["tracking", "Suivi et opérations", "analysis"]);
  if (!simulation) tabs.push(["bank-accounts", "Comptes bancaires", "balance"]);
  if (journal || simulation) tabs.push(["analysis", "Analyse", "frontier"]);
  else
    tabs.push(
      ["prediction", "Prédiction", "prediction"],
      ...analysisTabs.slice(1),
    );
  if (simulation)
    tabs.push(["validation", "Validation historique", "regression"]);

  return (
    <section
      className="portfolio-panel"
      aria-label={
        simulation ? `Vue d’ensemble ${title}` : "Vue d’ensemble du Portfolio"
      }
    >
      <header className="portfolio-heading">
        <div className="asset-title">
          <span className="asset-emblem stock">
            <Icon name="layers" size={24} />
          </span>
          <div>
            <span className="eyebrow">
              {simulation ? "STRATÉGIE PERSONNELLE" : "VUE D’ENSEMBLE"}
            </span>
            <h1>{title}</h1>
          </div>
        </div>
        {simulation && (
          <div className="portfolio-summary">
            <div className="portfolio-total">
              <span>Valeur simulée</span>
              <strong>{result ? money(result.total) : "—"}</strong>
            </div>
            <div>
              <span>Actifs détenus</span>
              <strong>
                {assets.filter((a) => (quantities[a.id] ?? 0) > 0).length}
                <small> / {assets.length} sélectionnés</small>
              </strong>
            </div>
          </div>
        )}
      </header>
      {journal && (
        <section
          className="portfolio-content portfolio-account-summary"
          aria-label="Synthèse du compte"
        >
          <div className="portfolio-summary-total">
            <span>
              <Icon name="wallet" size={18} />
              {partial ? "Patrimoine renseigné" : "Patrimoine total"}
            </span>
            <strong>{showKnownTotal ? money(knownTotal) : "—"}</strong>
          </div>
          <dl className="account-history-summary">
            <div>
              <dt>
                <Icon name="stock" size={16} />
                Titres
              </dt>
              <dd>{titleValue === undefined ? "—" : money(titleValue)}</dd>
            </div>
            <div>
              <dt>
                <Icon name="currency" size={16} />
                Liquidités courtier
              </dt>
              <dd>
                {brokerCash === undefined ? "—" : money(brokerCash)}
                <button
                  type="button"
                  className="broker-cash-link"
                  onClick={() => {
                    setCashEditor((previous) => ({
                      target:
                        cashAccounts.length === 1
                          ? cashAccounts[0]
                          : cashAccounts.length === 0
                            ? "broker"
                            : undefined,
                      revision: (previous?.revision ?? 0) + 1,
                    }));
                    setTab("bank-accounts");
                  }}
                >
                  {cashAccounts.length === 1
                    ? cashAccounts[0].name
                    : brokerCash === undefined
                      ? "Renseigner le solde"
                      : "Gérer les liquidités"}
                </button>
              </dd>
            </div>
            <div>
              <dt>
                <Icon name="bond" size={16} />
                Comptes bancaires
              </dt>
              <dd>{money(bankTotal)}</dd>
            </div>
          </dl>
          {missingPositions.length > 0 && (
            <p className="fine-print">
              Positions absentes du catalogue : {missingPositions.join(", ")}.
              Réimportez les actifs pour les valoriser.
            </p>
          )}
        </section>
      )}
      <TabList
        id="portfolio"
        label="Vues du Portfolio"
        value={tab}
        tabs={tabs}
        onChange={(key) => {
          if (key !== "positions") setPositionsOpen(false);
          setCashEditor(undefined);
          setTab(key);
        }}
      />
      <TabPanel id="portfolio" value={tab}>
        {tab === "positions" && positionsHeader}
        {tab === "attribution" && journal && costs && (
          <AttributionPanel
            journal={journal.state}
            assets={journal.assets}
            revision={historyRevision}
            held={assets}
            positions={displayPositions}
            costs={costs}
            save={journal.recordAverageCost}
          />
        )}
        {!validationActive &&
          tab !== "bank-accounts" &&
          analysisView !== "prediction" &&
          tab !== "tracking" &&
          showLoading && (
            <p role="status">Actualisation des valeurs du portefeuille…</p>
          )}
        {!validationActive &&
          tab !== "bank-accounts" &&
          analysisView !== "prediction" &&
          tab !== "tracking" &&
          error && (
            <p className="error" role="alert">
              {error}{" "}
              <button
                className="secondary-button"
                onClick={() => setRevision((v) => v + 1)}
              >
                Réessayer
              </button>
            </p>
          )}
        {!validationActive &&
          tab !== "bank-accounts" &&
          tab !== "tracking" &&
          !assets.length && (
            <p className="portfolio-guidance">
              <Icon name="star" size={18} />
              <span>
                {simulation
                  ? "Ajoutez des actifs à cette stratégie pour commencer."
                  : "Ajoutez une étoile or à vos actifs détenus pour commencer."}
              </span>
              {!simulation && (
                <Link to="/markets/stock">
                  Explorer les actions <Icon name="arrow" size={16} />
                </Link>
              )}
            </p>
          )}
        {!simulation && bankError && (
          <p className="error" role="alert">
            {bankError}
          </p>
        )}
        {tab === "analysis" && (
          <TabList
            id="portfolio-analysis"
            label="Outils d’analyse"
            value={analysisTab}
            tabs={simulation ? analysisTabs.slice(0, 3) : analysisTabs}
            onChange={setAnalysisTab}
          />
        )}
        {tab === "tracking" && journal && (
          <Suspense fallback={null}>
            <PortfolioTracker journal={journal} quantities={quantities} />
          </Suspense>
        )}
        {tab === "bank-accounts" && !simulation && (
          <Suspense fallback={null}>
            <BankAccounts
              key={cashEditor?.revision ?? 0}
              accounts={bankAccounts}
              onChange={updateBankAccounts}
              initialEditor={cashEditor?.target}
            />
          </Suspense>
        )}
        <TabPanel
          id="portfolio-analysis"
          value={analysisTab}
          active={tab === "analysis"}
        >
          <PortfolioPrediction
            active={analysisView === "prediction"}
            holdings={holdings}
            dataRevision={historyRevision}
          />
          {analysisView === "volatility" && (
            <Suspense fallback={null}>
              <VolatilityPanel
                holdings={JSON.parse(holdings)}
                assets={assets}
                lockedAssetIds={lockedAssetIds}
                years={frontierYears}
                onYearsChange={setFrontierYears}
              />
            </Suspense>
          )}
          {analysisView === "quant" && (
            <QuantPanel
              key={holdings + historyRevision + JSON.stringify(lockedAssetIds)}
              holdings={holdings}
              locks={lockedAssetIds}
            />
          )}
          {includeCorrelation && (
            <Suspense fallback={null}>
              <CorrelationPanel
                correlation={result?.correlation}
                years={years}
                onYearsChange={setYears}
              />
            </Suspense>
          )}
        </TabPanel>
        {simulation && validationActive && (
          <label className="strategy-method">
            Méthode
            <select
              value={method}
              onChange={(event) => setMethod(event.target.value)}
            >
              {validationTabs.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        {simulation &&
          (
            [
              "volatility",
              "mean_reversion",
              "correlation",
              "risk_parity",
              "momentum_rotation",
            ] as const
          ).map((mode) => (
            <div
              key={mode}
              hidden={!validationActive || method !== `validation-${mode}`}
            >
              <Suspense fallback={null}>
                <ValidationPanel
                  holdings={
                    mode === "momentum_rotation" ? rotationHoldings : holdings
                  }
                  mode={mode}
                  dataRevision={validationRevision}
                />
              </Suspense>
            </div>
          ))}
        <div
          className={
            tab === "positions" && !simulation
              ? "positions-dashboard"
              : undefined
          }
        >
          {tab === "positions" && journalState && (
            <PositionsHistory
              journal={journalState}
              revision={historyRevision}
              value={titleValue}
              openingValue={historyOpeningValue}
            />
          )}
          {tab === "positions" &&
            (simulation ? (
              <section
                className="portfolio-content"
                aria-label="Positions détenues"
              >
                <h2>Positions</h2>
                {positionTable}
              </section>
            ) : (
              <details
                className="portfolio-content positions-disclosure"
                onToggle={(event) => setPositionsOpen(event.currentTarget.open)}
              >
                <summary>
                  <span>Liste des positions</span>
                  <small>{assets.length}</small>
                </summary>
                {positionTable}
              </details>
            ))}
          {tab === "positions" && (
            <>
              <section
                className="portfolio-content portfolio-allocation"
                aria-label="Répartition du portefeuille"
              >
                <div className="portfolio-section-heading">
                  <div>
                    <h2>
                      Répartition par{" "}
                      {allocationView === "assets" ? "actif" : "secteur"}
                    </h2>
                  </div>
                  <label className="allocation-view-control">
                    <span>Afficher par</span>
                    <select
                      aria-label="Répartition par"
                      value={allocationView}
                      onChange={(e) => setAllocationView(e.target.value)}
                    >
                      <option value="assets">Actif</option>
                      <option value="sectors">Secteur</option>
                    </select>
                  </label>
                </div>
                {displayedResult?.positions.length ? (
                  <AllocationChart
                    key={allocationView}
                    positions={
                      allocationView === "assets"
                        ? displayedResult.positions
                        : sectorPositions
                    }
                    label={allocationView === "assets" ? "ACTIF" : "SECTEUR"}
                    total={displayedResult.total}
                  />
                ) : (
                  <div className="portfolio-empty">
                    Renseignez vos quantités dans Positions pour afficher la
                    répartition.
                  </div>
                )}
              </section>
            </>
          )}
        </div>
        {!validationActive &&
          tab !== "bank-accounts" &&
          tab !== "volatility" &&
          tab !== "prediction" &&
          !!displayedResult?.excluded.length && (
            <div className="portfolio-exclusions">
              <p>Positions non valorisées :</p>
              {displayedResult.excluded.map((entry) => (
                <p key={entry.id}>
                  {entry.name} : {entry.reason}
                </p>
              ))}
            </div>
          )}
      </TabPanel>
    </section>
  );
}
