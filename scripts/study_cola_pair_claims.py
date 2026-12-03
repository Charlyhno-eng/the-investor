"""Audit published KO/PEP claims without changing the app or the source database."""

import argparse
import json
import sqlite3
import tempfile
from contextlib import closing
from datetime import date
from pathlib import Path

import numpy as np
from numpy.lib.stride_tricks import sliding_window_view

CAPITAL = 10_000.0
FEE = 0.0012
BORROW_RATE = 0.01
FORMATION = 252
TRADING = 126
PERIODS = {
    "tutoriel": ("2010-11-18", "2025-02-21"),
    "apres_tutoriel": ("2025-02-24", "2026-12-02"),
    "5_ans": ("2021-12-02", "2026-12-02"),
    "10_ans": ("2016-12-02", "2026-12-02"),
    "historique_long": ("1973-06-04", "2026-12-02"),
    "date_du_reel": ("1973-06-04", "2026-10-12"),
    "avant_2003": ("1973-06-04", "2002-12-31"),
    "depuis_2003": ("2003-01-02", "2026-12-02"),
}


def rolling_ols(close, window):
    samples = sliding_window_view(close, window, axis=0)[:-1]
    y, x = samples[:, 0], samples[:, 1]
    y_avg, x_avg = y.mean(axis=1), x.mean(axis=1)
    y_centered, x_centered = y - y_avg[:, None], x - x_avg[:, None]
    beta = (x_centered * y_centered).sum(axis=1) / (x_centered**2).sum(axis=1)
    sigma = (y_centered - beta[:, None] * x_centered).std(axis=1, ddof=1)
    spread = close[window:, 0] - beta * close[window:, 1]
    z = (spread - (y_avg - beta * x_avg)) / np.maximum(sigma, 1e-12)
    return np.pad(beta, (window, 0), constant_values=np.nan), np.pad(
        z, (window, 0), constant_values=np.nan
    )


def metrics(curve, days, **extra):
    elapsed = (days[-1] - days[0]) / 365.25
    return dict(
        total=float(curve[-1] / curve[0] - 1),
        cagr=float((curve[-1] / curve[0]) ** (1 / elapsed) - 1),
        drawdown=float(np.min(curve / np.maximum.accumulate(curve) - 1)),
        **extra,
    )


def account(close, dividends, days, start, pending_signals, fee=FEE, *, ols=None):
    """Fixed quantities between orders. Signals always execute at the next close."""
    equity = np.full(len(days) - start, CAPITAL)
    cash = CAPITAL
    units = np.zeros(2)
    pending = None
    opened = 0
    commissions = borrow = 0.0
    side = 0
    entry_gap = hedge = 0.0
    for i in range(start, len(days)):
        price = close[i]
        if side:
            short_value = np.maximum(-units, 0) @ close[i - 1]
            charge = short_value * BORROW_RATE * (days[i] - days[i - 1]) / 365.25
            borrow += charge
            cash += units @ dividends[i] - charge
        nav = cash + units @ price
        if nav <= 0:
            equity[i - start :] = 0
            break
        if pending is not None:
            desired, beta = pending
            new_units = np.zeros(2)
            if desired:
                hedge_at_fill = price[0] / price[1] if beta is None else beta
                weights = np.array([1.0, hedge_at_fill])
                new_units = np.floor(weights * nav / ((1 + fee) * (weights @ price)))
                if np.all(new_units > 0):
                    new_units[1] *= -1
                    new_units *= desired
                    opened += 1
                else:
                    new_units[:] = 0
                    desired = 0
            traded = (new_units - units) * price
            commission = sum(abs(traded)) * fee
            commissions += commission
            cash -= traded.sum() + commission
            nav -= commission
            units, side, hedge = new_units, desired, beta or 0.0
            entry_gap = price[0] - hedge * price[1]
        equity[i - start] = nav
        pending = None
        if ols is not None:
            if side:
                signed_move = side * (price[0] - hedge * price[1] - entry_gap)
                if (
                    signed_move >= 0.05 * abs(entry_gap)
                    or signed_move <= -0.025 * abs(entry_gap)
                    or abs(units * price).sum() > 2 * nav
                ):
                    pending = (0, 0.0)
            if pending_signals[i]:
                beta = ols[i]
                if beta > 0 and abs(price[0] - beta * price[1]) > 1e-12:
                    pending = (pending_signals[i], beta)
        elif np.isfinite(pending_signals[i]) and pending_signals[i] != side:
            pending = (pending_signals[i], None)
    return metrics(
        equity, days[start:], entries=opened, commissions=commissions, borrow=borrow
    )


def distance_control(close, dividends, ordinals, start):
    """Archived distance rule and 50/50 control used in the original audit."""
    total = np.vstack(
        (
            np.zeros(2),
            np.cumsum(np.log((close[1:] + dividends[1:]) / close[:-1]), axis=0),
        )
    )
    scores = np.zeros(len(close) - start)
    for i in range(start, len(close), TRADING):
        formation = total[i - FORMATION + 1 : i + 1]
        normalized = np.exp(formation - formation[0])
        sigma = np.std(normalized[:, 0] - normalized[:, 1], ddof=1)
        if sigma > 1e-12:
            relative = np.exp(total[i : i + TRADING] - total[i])
            scores[i - start : i - start + len(relative)] = (
                relative[:, 0] - relative[:, 1]
            ) / sigma
    close, dividends, ordinals = close[start:], dividends[start:], ordinals[start:]
    passive_units = np.floor(CAPITAL / (2 * (1 + FEE) * close[1]))
    passive_value = float(passive_units @ close[1])
    passive_cash = CAPITAL - passive_value - passive_value * FEE
    passive = passive_cash + close @ passive_units
    passive[2:] += np.cumsum(dividends[2:] @ passive_units)
    passive[0] = CAPITAL
    cash = CAPITAL
    equity = np.full(len(close), CAPITAL)
    units = np.zeros(2)
    side = 0
    pending = None
    for i in range(1, len(close)):
        if side:
            short = 1 if side > 0 else 0
            borrow = (
                -units[short]
                * close[i - 1, short]
                * BORROW_RATE
                * (ordinals[i] - ordinals[i - 1])
                / 365.25
            )
            cash += float(units @ dividends[i]) - borrow
        nav = cash + float((units * close[i]).sum())
        if side and nav <= 0:
            pending = 0
        if pending is not None:
            fills = np.zeros(2)
            if pending:
                fills = np.floor(nav / (2 * (1 + FEE) * close[i]))
                if np.all(fills > 0):
                    fills *= [pending, -pending]
                else:
                    fills[:] = 0
            volumes = (fills - units) * close[i]
            commissions = abs(volumes) * FEE
            cash -= float(volumes.sum() + commissions.sum())
            nav -= float(commissions.sum())
            units = fills
            side = pending if np.any(fills) else 0
            pending = None
        if nav <= 0:
            equity[i:] = 0
            break
        equity[i] = nav
        boundary = (i + 1) % TRADING == 0
        if side:
            if (
                boundary
                or scores[i] * side >= 0
                or abs(units * close[i]).sum() > 2 * nav
            ):
                pending = 0
        elif not boundary and abs(scores[i]) > 2:
            pending = 1 if scores[i] < 0 else -1
    return {"current": metrics(equity, ordinals), "passive": metrics(passive, ordinals)}


def audit(dates, close, dividends):
    ordinals = np.array([date.fromisoformat(d).toordinal() for d in dates])
    models = {}
    for window in (126, 252, 504):
        beta, z = rolling_ols(close, window)
        previous = np.roll(z, 1)
        signal = (1 * ((previous < -0.75) & (z > -0.75))) - (
            1 * ((previous > 0.25) & (z < 0.25))
        )
        models[window] = (beta, signal)
        for end in (3300, 7300):
            short_beta, short_z = rolling_ols(close[:end], window)
            np.testing.assert_array_equal(short_beta, beta[:end])
            np.testing.assert_array_equal(short_z, z[:end])
    comparisons = {}
    for name, (first, last) in PERIODS.items():
        start, stop = dates.searchsorted(first), dates.searchsorted(last, side="right")
        result = distance_control(
            close[:stop], dividends[:stop], ordinals[:stop], start
        )
        for window, (beta, signal) in models.items():
            for fee in (FEE, 2 * FEE):
                result[f"ols_{window}_{fee}"] = account(
                    close[:stop],
                    dividends[:stop],
                    ordinals[:stop],
                    start,
                    signal[:stop],
                    fee,
                    ols=beta[:stop],
                )
        gross = (close[1:stop] + dividends[1:stop]) / close[: stop - 1]
        run = np.r_[0.0, np.cumsum(np.log(gross[:, 0] / gross[:, 1]))]
        for lookback in (1, 5, 21, 63, 252):
            for step in (1, 5, 21):
                signal = np.full(stop, np.nan)
                i = np.arange(start, stop, step)
                signal[i] = -np.sign(run[i] - run[i - lookback])
                result[f"laggard_{lookback}_{step}"] = account(
                    close[:stop],
                    dividends[:stop],
                    ordinals[:stop],
                    start,
                    signal,
                )
                signal[i] = np.minimum(signal[i], 0)
                result[f"pep_laggard_{lookback}_{step}"] = account(
                    close[:stop],
                    dividends[:stop],
                    ordinals[:stop],
                    start,
                    signal,
                )
        comparisons[name] = dict(
            start=str(dates[start]), end=str(dates[stop - 1]), **result
        )
    return comparisons


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", type=Path, default=Path("data/investor.sqlite3"))
    parser.add_argument(
        "--output", type=Path, default=Path("data/backtests/cola-pair-claims.json")
    )
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="investor-cola-claims-") as directory:
        with (
            closing(
                sqlite3.connect(f"{args.db.resolve().as_uri()}?mode=ro", uri=True)
            ) as original,
            closing(sqlite3.connect(Path(directory) / "research.sqlite3")) as copied,
        ):
            original.backup(copied)
            rows = copied.execute(
                """
                SELECT ko.date, ko.value, pep.value, COALESCE(dko.amount,0),
                       COALESCE(dpep.amount,0)
                FROM price_observations ko
                JOIN price_observations pep ON pep.date=ko.date AND pep.asset_id='yf-pep'
                JOIN dividend_imports cko ON cko.asset_id=ko.asset_id
                JOIN dividend_imports cpep ON cpep.asset_id=pep.asset_id
                LEFT JOIN dividends dko ON dko.asset_id=ko.asset_id AND dko.date=ko.date
                LEFT JOIN dividends dpep ON dpep.asset_id=pep.asset_id AND dpep.date=ko.date
                WHERE ko.asset_id='yf-ko'
                  AND ko.date BETWEEN MAX(cko.first_date,cpep.first_date)
                                  AND MIN(cko.last_date,cpep.last_date)
                ORDER BY ko.date
                """
            ).fetchall()
        if not rows or rows[0][0] > "1972-06-01" or rows[-1][0] < "2026-12-02":
            raise SystemExit("Required coverage: 1972-06-01 to 2026-12-02.")
        dates = np.array([row[0] for row in rows])
        values = np.asarray([row[1:] for row in rows], dtype=float)
        results = audit(dates, values[:, :2], values[:, 2:])
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(results, indent=2, allow_nan=False) + "\n")


if __name__ == "__main__":
    main()
