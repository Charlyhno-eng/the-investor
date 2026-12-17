import { Fragment, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { post } from "../../lib/api";
import { categories, date } from "../../lib/format";
import { stockCountry } from "../../lib/countries";
import { Icon } from "../../components/Icon";
import { RegressionDeviation, type Deviation } from "./RegressionDeviation";
import type { Asset } from "../../lib/types";
type Row = Deviation;
import { useMomentumScores } from "../momentum/useMomentumScores";
import { MomentumCell, MomentumHeading } from "../momentum/MomentumCell";
export function WatchlistPanel({ assets }: { assets: Asset[] }) {
  const momentum = useMomentumScores(assets);
  const orderedAssets = useMemo(
    () =>
      [...assets].sort(
        (a, b) =>
          categories.findIndex((c) => c.id === a.category) -
          categories.findIndex((c) => c.id === b.category),
      ),
    [assets],
  );
  const supportsDeviation = (a: Asset) =>
    ["stock", "crypto", "etf"].includes(a.category);
  const [rows, setRows] = useState(() => new Map<string, Row>());
  const [error, setError] = useState("");
  const revision = JSON.stringify(
    assets
      .filter(supportsDeviation)
      .map((a) => [a.id, a.data_revision, a.last_date, a.last_value]),
  );
  useEffect(() => {
    const controller = new AbortController();
    setRows(new Map());
    setError("");
    const assetIds = (JSON.parse(revision) as [string, string, number][]).map(
      ([id]) => id,
    );
    if (!assetIds.length) return () => controller.abort();
    post<{ positions: Row[] }>(
      "/portfolio/regression",
      { asset_ids: assetIds },
      controller.signal,
    )
      .then((r) => {
        if (!controller.signal.aborted)
          setRows(new Map(r.positions.map((row) => [row.id, row])));
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [revision]);
  return (
    <section
      className="portfolio-panel watch-overview"
      aria-label="Vue d’ensemble de la Watchlist"
    >
      <header className="portfolio-heading">
        <div className="asset-title">
          <span className="asset-emblem stock">
            <Icon name="star" size={24} />
          </span>
          <div>
            <span className="eyebrow">
              VOTRE SÉLECTION · {assets.length} ACTIF
              {assets.length > 1 ? "S" : ""}
            </span>
            <h1>Watchlist</h1>
          </div>
        </div>
      </header>
      <section className="portfolio-content">
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {assets.length ? (
          <div className="table-scroll">
            <table className="positions-table">
              <thead>
                <tr>
                  <th>Actif</th>
                  <th>Date du cours</th>
                  <th>
                    <MomentumHeading />
                  </th>
                  <th>Écart à la régression</th>
                </tr>
              </thead>
              <tbody>
                {orderedAssets.map((a, index) => {
                  const row = rows.get(a.id);
                  return (
                    <Fragment key={a.id}>
                      {(index === 0 ||
                        orderedAssets[index - 1].category !== a.category) && (
                        <tr className="watchlist-class-heading">
                          <th colSpan={4}>
                            <span>
                              {
                                categories.find((c) => c.id === a.category)
                                  ?.name
                              }
                            </span>{" "}
                            <b>
                              {
                                assets.filter(
                                  (item) => item.category === a.category,
                                ).length
                              }
                            </b>
                          </th>
                        </tr>
                      )}
                      <tr
                        className={
                          index > 0 &&
                          orderedAssets[index - 1].category !== a.category
                            ? "position-category-start"
                            : undefined
                        }
                      >
                        <th>
                          <Link to={`/assets/${a.id}?library=watchlist`}>
                            {a.name}
                          </Link>
                          <small>
                            {a.category === "stock"
                              ? `${stockCountry(a)} · `
                              : ""}
                            {a.unit}
                          </small>
                        </th>
                        <td className="watch-date">{date(a.last_date)}</td>
                        <td>
                          <MomentumCell asset={a} momentum={momentum} />
                        </td>
                        <td>
                          {supportsDeviation(a) ? (
                            <RegressionDeviation deviation={row} />
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="portfolio-empty">
            Ajoutez des actifs avec une étoile argent.
          </p>
        )}
      </section>
    </section>
  );
}
