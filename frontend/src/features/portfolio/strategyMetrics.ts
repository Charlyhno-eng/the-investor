export const metricRows = [
  { key: "total_return", label: "Rendement net" },
  { key: "cagr", label: "CAGR net" },
  {
    key: "max_drawdown",
    label: "Drawdown maximal",
    hint: "Baisse moins forte",
  },
  { key: "volatility", label: "Volatilité annualisée", lower: true },
  {
    key: "annual_turnover",
    label: "Rotation annuelle hors entrée",
    lower: true,
  },
  { key: "worst_quarter", label: "Pire trimestre complet" },
  { key: "sharpe", label: "Sharpe · taux de référence 0 %", format: "number" },
  {
    key: "cost_eur",
    label: "Frais payés (€)",
    lower: true,
    format: "money",
  },
  {
    key: "positive_quarters",
    label: "Trimestres complets positifs",
    format: "quarters",
  },
  {
    key: "winning_quarters",
    label: "Trimestres complets battant la référence",
    format: "quarters",
  },
  {
    key: "market_exposure",
    label: "Exposition au marché",
    neutral: true,
    hint: "Part moyenne du capital investi depuis la première exécution",
  },
] as const;
