"""Fixed PSP5 rules. Select by CAGR minus half the absolute drawdown in 2016–21."""

import json
import sqlite3
import tempfile
from datetime import date
from pathlib import Path

import numpy as np

from investor import db
from investor.portfolio import psp5_agreement as engine
from investor.portfolio.sp500_simulation import sampled_returns


def candidates(p):
    r = np.diff(np.log(p), prepend=np.log(p[0]))
    loss = np.minimum(r, 0)
    # Shock: wait until large negative sessions age out.
    shock = np.where(engine.rolling_mean(loss**2, 10) * 252 > 0.25**2, 0.4, 1.0)
    # Recovery: only de-risk if still below the short trend after a correction.
    peak = np.r_[p[:31], np.lib.stride_tricks.sliding_window_view(p, 32).max(axis=1)]
    recovery = np.where((p < 0.94 * peak) & (p < engine.rolling_mean(p, 8)), 0.35, 1.0)
    # Drift: negative returns on most days and a negative cumulative return.
    drift = np.where(
        (engine.rolling_mean((r < 0).astype(float), 32) > 0.56)
        & (engine.rolling_mean(r, 32) < 0),
        0.5,
        1.0,
    )
    return dict(shock=shock, recovery=recovery, drift=drift)


def score(p, start, fee, target, years=5):
    curves, costs, _ = engine.books([], p, start, 10000, fee, True, target=target)
    return [
        [
            float((v[-1] / v[0]) ** (1 / years) - 1),
            float(min(v / np.maximum.accumulate(v) - 1)),
            float(cost),
        ]
        for v, cost in zip(curves.T, costs, strict=True)
    ]


def main():
    with (
        tempfile.TemporaryDirectory() as folder,
        sqlite3.connect(
            f"file:{db.DATA_DIR}/investor.sqlite3?mode=ro", uri=True
        ) as src,
        sqlite3.connect(Path(folder) / "copy.db") as copy,
    ):
        src.backup(copy)
        rows = copy.execute(
            "select * from observations where asset_id='yf-psp5.pa' order by 2"
        ).fetchall()
    days = [row[1] for row in rows]
    p = np.array([row[2] for row in rows])
    rules = dict(**candidates(p), current=engine.targets(days, p))
    report = {}
    for a, b in [
        ("2016", "2022"),
        ("2022", "2025"),
        ("2025", "2027"),
        ("2016", "2027"),
    ]:
        i, j = np.searchsorted(days, [a, b])
        for fee in [0.0012, 0.0024]:
            result = {}
            for name, t in rules.items():
                result["passive"], result[name] = score(
                    p[:j],
                    i,
                    fee,
                    t[:j],
                    (date.fromisoformat(days[j - 1]) - date.fromisoformat(days[i])).days
                    / 365.25,
                )
            report[f"{days[i]} — {days[j - 1]} · {fee}"] = result
            if len(report) == 1:
                winner = max(
                    candidates(p), key=lambda k: result[k][0] + 0.5 * result[k][1]
                )
                print(winner)
            print(
                a,
                b,
                fee,
                {
                    k: np.round(np.array(v[:2]) * 100, 2).tolist()
                    for k, v in result.items()
                },
            )
    sims = []
    for seed in range(71100, 71300):
        x = np.r_[
            p,
            p[-1] * np.exp(np.cumsum(sampled_returns(np.diff(np.log(p)), 1260, seed))),
        ]
        sims.append(score(x, len(p) - 1, 0.0012, candidates(x)[winner]))
    wins = np.array(sims)[:, 1, :2] > np.array(sims)[:, 0, :2]
    print(wins.sum(axis=0), wins.all(axis=1).sum())
    (db.DATA_DIR / "backtests" / "pea-recovery.json").write_text(
        json.dumps(dict(winner=winner, history=report, simulations=sims), indent=2)
    )


if __name__ == "__main__":
    main()
