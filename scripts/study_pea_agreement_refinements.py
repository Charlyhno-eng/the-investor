"""Research variants of the PSP5 agreement strategy on a private SQLite copy."""

import json
import sqlite3
import subprocess
import tempfile
from concurrent.futures import ProcessPoolExecutor
from contextlib import closing
from datetime import date
from itertools import product
from pathlib import Path

import numpy as np
import study_pea_sharpe_hybrid as hybrid
import study_pea_sharpe_models as core
import study_pea_timing as base
import study_sp500_online_ensemble as online

from investor.assets.momentum import months_before
from investor.portfolio import psp5_agreement

OUT = Path("data/backtests/pea-agreement-refinements.json")
CURRENT = ("binary", 32, 0.8, 0.0, 0.05, 0.25)
GRID = (
    [
        ("binary", w, threshold, 0.0, band, 0.25)
        for w, threshold, band in product(
            (24, 28, 32, 36, 40), (0.77, 0.8, 0.83), (0.03, 0.05, 0.08)
        )
    ]
    + [
        ("smooth", w, 0.8, width, band, 0.25)
        for w, width, band in product((28, 32, 36), (0.02, 0.05), (0.05, 0.08))
    ]
    + [
        ("vote", w, 0.8, spread, band, 0.25)
        for w, spread, band in product((28, 32, 36), (4, 8), (0.05, 0.08))
    ]
    + [
        ("binary", 32, 0.8, 0.0, band, weight)
        for band, weight in product((0.05, 0.08), (0.15, 0.35, 0.45))
    ]
)
GRID.remove(CURRENT)
SELECTION = [
    ("2015-01-01", "2016-12-31"),
    ("2017-01-01", "2018-12-31"),
    ("2019-01-01", "2020-12-31"),
]
LOTS = [
    ("5y", 5, 1000, 99102000, False),
    ("10y", 10, 300, 99104000, False),
    ("post2020", 5, 300, 99105000, True),
]
PLAN = (
    "Rank by equally weighted mean Sharpe gains on the three pre-2021 PSP5 "
    "periods and 200 pre-2021 block paths. Prefer candidates whose simulated "
    "means improve Sharpe, CAGR and drawdown vs current and passive, and whose "
    "historical means improve all three vs current. If none qualify, freeze "
    "the top Sharpe candidate as diagnostic only. Adoption further requires "
    "positive lower 95% paired bounds for all three metrics vs both controls "
    "in each reserved lot; improvement vs both on 2021+ and on recent 3/5/10y "
    "and no degradation vs current on 2021+ with doubled fees and two closes."
)


def model_targets(days, prices, rules):
    ensemble = online.weights(
        prices,
        [hybrid.ARCHIVE],
        days=days,
        regression_scores=hybrid.scores(days, prices),
    )[0]
    changes = np.diff(np.log(prices), prepend=np.log(prices[0]))
    ratios = {}
    for family, window, threshold, size, _, weight in rules:
        windows = (
            (window - int(size), window, window + int(size))
            if family == "vote"
            else (window,)
        )
        for w in windows:
            if w not in ratios:
                ratios[w] = psp5_agreement.rolling_mean(
                    np.minimum(changes, 0) ** 2, w
                ) / np.maximum(psp5_agreement.rolling_mean(changes**2, w), 1e-12)
        if family == "smooth":
            signal = np.clip((threshold + size - ratios[window]) / (2 * size), 0, 1)
        else:
            signal = np.mean([ratios[w] <= threshold for w in windows], axis=0)
        yield (weight * ensemble + (1 - weight) * signal) * (
            0.5 + 0.5 * np.minimum(ensemble, signal)
        )


def evaluate(lib, days, prices, rules, start, end=None, fee=0.0012, delay=1):
    hi = len(days) if end is None else days.searchsorted(end, side="right")
    days, prices = days[:hi], prices[:hi]
    first = days.searchsorted(start)
    elapsed = (
        date.fromisoformat(days[-1]) - date.fromisoformat(days[first])
    ).days / 365.25
    rows = np.zeros((len(rules) + 1, len(core.METRICS)))
    ledger = core.ledger(lib)
    ledger(hi, first, 1, delay, -1.0, fee, elapsed, prices, np.ones(hi), rows[0])
    for rule, target, row in zip(
        rules, model_targets(days, prices, rules), rows[1:], strict=True
    ):
        ledger(hi, first, 1, delay, rule[4], fee, elapsed, prices, target, row)
    assert np.isfinite(rows).all()
    return rows


def chunk(args):
    lib, days, prices, rules, years, seeds, recent = args
    future = base.future_sessions(date.fromisoformat(days[-1]), years)
    cal = np.r_[days, future]
    source = prices[days.searchsorted("2021-01-01") :] if recent else prices
    returns = np.diff(np.log(source))
    output = []
    for seed in seeds:
        increments = base.sampled_returns(returns, len(future), seed)
        path = np.r_[prices, prices[-1] * np.exp(np.cumsum(increments))]
        output.append(evaluate(lib, cal, path, rules, days[-1]))
    return output


def batch(pool, lib, days, prices, rules, years, count, seed, recent=False):
    args = [
        (lib, days, prices, rules, years, seeds, recent)
        for seeds in np.array_split(np.arange(seed, seed + count), 16)
    ]
    return np.concatenate(list(pool.map(chunk, args)))


def main():
    report = dict(
        plan=PLAN,
        metrics=core.METRICS,
        current=CURRENT,
        grid=GRID,
        selection_periods=SELECTION,
        selection_lot=[5, 200, 99100000],
        lots=LOTS,
    )
    with (
        closing(
            sqlite3.connect(f"file:{base.DATA_DIR}/investor.sqlite3?mode=ro", uri=True)
        ) as src,
        closing(sqlite3.connect(":memory:")) as copy,
        tempfile.TemporaryDirectory() as tmp,
        ProcessPoolExecutor(max_workers=4) as pool,
    ):
        src.backup(copy)
        days, prices = base.read_data(copy, "yf-psp5.pa")
        # Use the same price series as the production PSP5 history.
        lib = str(Path(tmp) / "allocation.so")
        subprocess.run(
            [
                "cc",
                "-O3",
                "-shared",
                "-fPIC",
                str(Path(__file__).with_name("pea_sharpe_allocation.c")),
                "-lm",
                "-o",
                lib,
            ],
            check=True,
        )
        for n in (403, 2011, len(days)):
            np.testing.assert_allclose(
                next(model_targets(days[:n], prices[:n], [CURRENT])),
                psp5_agreement.targets(days[:n], prices[:n]),
                atol=1e-10,
                rtol=0,
            )
        end = date.fromisoformat(days[-1])
        start = months_before(end, 60).isoformat()
        first = days.searchsorted(start)
        curves, costs, _ = psp5_agreement.books(
            days, prices, first, 10000, 0.0012, True
        )
        row = evaluate(lib, days, prices, [CURRENT], start)
        returns = np.diff(curves, axis=0) / curves[:-1]
        drawdown = (curves / np.maximum.accumulate(curves, axis=0) - 1).min(axis=0)
        np.testing.assert_allclose(
            row[:, [0, 2, 4]].T,
            [
                np.sqrt(252) * returns.mean(axis=0) / returns.std(axis=0, ddof=1),
                drawdown,
                costs,
            ],
            atol=1e-8,
            rtol=0,
        )
        rules = [CURRENT, *GRID]
        cut = days.searchsorted("2021-01-01")
        hist = np.mean(
            [evaluate(lib, days, prices, rules, a, b) for a, b in SELECTION], axis=0
        )
        sim = batch(pool, lib, days[:cut], prices[:cut], rules, 5, 200, 99100000).mean(
            axis=0
        )
        eligible = np.flatnonzero(
            (hist[2:, :3] > hist[1, :3]).all(axis=1)
            & (sim[2:, :3] > np.maximum(sim[0, :3], sim[1, :3])).all(axis=1)
        )
        ranks = (hist[2:, 0] + sim[2:, 0]) / 2
        winner = GRID[
            eligible[ranks[eligible].argmax()] if len(eligible) else ranks.argmax()
        ]
        report.update(
            source=[days[0], days[-1], len(days)],
            frozen=winner,
            eligible=eligible.tolist(),
            selection_history=hist.tolist(),
            selection_simulation=sim.tolist(),
            history={},
            audits={},
            rolling={},
        )
        print(f"Frozen {winner}. Eligible: {len(eligible)}/{len(GRID)}", flush=True)
        finalists = [CURRENT, winner]
        for label, start in [
            ("2021+", "2021-01-01"),
            *((f"{y}y", months_before(end, 12 * y).isoformat()) for y in (1, 3, 5, 10)),
        ]:
            report["history"][label] = evaluate(
                lib, days, prices, finalists, start
            ).tolist()
        report["stress"] = evaluate(
            lib, days, prices, finalists, "2021-01-01", fee=0.0024, delay=2
        ).tolist()
        for year, month in product(range(2021, 2024), range(1, 13)):
            start = date(year, month, 1)
            stop = months_before(start, -36)
            if stop <= end:
                report["rolling"][start.isoformat()] = evaluate(
                    lib, days, prices, finalists, start.isoformat(), stop.isoformat()
                ).tolist()
        OUT.write_text(json.dumps(report, allow_nan=False))
        for label, years, count, seed, recent in LOTS:
            rows = batch(pool, lib, days, prices, finalists, years, count, seed, recent)
            report["audits"][label] = {
                "mean": rows.mean(axis=0).tolist(),
                "paired": {
                    reference: {
                        skill: core.paired(rows[:, 2, i], rows[:, j, i])
                        for i, skill in enumerate(core.METRICS[:3])
                    }
                    for j, reference in enumerate(("passive", "current"))
                },
            }
            OUT.write_text(json.dumps(report, allow_nan=False))
            print(label, count, flush=True)


if __name__ == "__main__":
    main()
