import { number, percent } from "../../lib/format";

type Line = {
  color: string;
  title: string;
  points: { value: number }[];
};

export function StrategyLegend({
  lines,
  capital,
  label = "Légende des courbes",
}: {
  lines: Line[];
  capital: number;
  label?: string;
}) {
  return (
    <div
      className="performance-series-summary validation-chart-legend"
      role="group"
      aria-label={label}
    >
      {lines.map(({ title, color, points }, index) => {
        const value = points.at(-1)?.value;
        const ratio = value == null ? null : value / 100;
        return (
          <div key={index}>
            <span>
              <i style={{ background: color }} aria-hidden="true" />
              {title}
            </span>
            {ratio != null && (
              <div className="strategy-amount">
                <strong>{number(capital * ratio)} €</strong>
                <small className={ratio >= 1 ? "positive" : "negative"}>
                  {percent(ratio - 1, true)}
                </small>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
