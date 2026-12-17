"""Quarterly Paris stock sleeves against the unchanged five-model ETF."""

import json
import sqlite3
import tempfile
from pathlib import Path

import numpy as np
import pandas as pd

from investor import db
from investor.portfolio import psp5_agreement as engine


def data():
    with (
        tempfile.TemporaryDirectory() as folder,
        sqlite3.connect(
            f"file:{db.DATA_DIR}/investor.sqlite3?mode=ro", uri=True
        ) as src,
        sqlite3.connect(Path(folder) / "copy.db") as copy,
    ):
        src.backup(copy)

        def panel(table):
            rows = copy.execute(
                f"""select o.* from {table} o join assets a on a.id=o.asset_id where o.date>='2014-05-20' and (o.asset_id='yf-psp5.pa' or (a.category='stock' and a.id like '%.pa'))"""
            )
            return pd.DataFrame([tuple(r[:3]) for r in rows]).pivot(
                index=1, columns=0, values=2
            )

        adj = panel("observations")
        days = adj["yf-psp5.pa"].dropna().index
        names = sorted(adj.columns.drop("yf-psp5.pa"))

        def align(table):
            return panel(table).reindex(index=days, columns=names)

        return (
            days,
            adj.loc[days, "yf-psp5.pa"].to_numpy(),
            names,
            adj.loc[days, names],
            align("price_observations").to_numpy(),
            align("dividends").fillna(0).to_numpy(),
        )


def sleeve(start, end, fee, budget, rank, gate, raw, div, quarters):
    cash = budget
    units = np.zeros(raw.shape[1])
    v = np.full(end - start, float(budget))
    cuts = np.r_[start, quarters[(quarters > start) & (quarters < end - 1)], end - 1]
    for i, j in zip(cuts[:-1], cuts[1:], strict=True):
        cash += units @ div[i + 1]
        price = raw[i + 1]
        assert np.isfinite(price[units > 0]).all()
        price = np.nan_to_num(price)
        nav = cash + units @ price
        ids = rank[i]
        target = np.zeros_like(units)
        if gate[i] and len(ids):
            assert (price[ids] > 0).all()
            target[ids] = np.floor(nav * (1 - 2 * fee) / len(ids) / price[ids])
        cash = nav - target @ price - abs(target - units) @ price * fee
        assert cash >= -1e-7
        units = target
        held = units > 0
        path = raw[i + 1 : j + 1, held] @ units[held]
        assert np.isfinite(path).all()
        v[i + 1 - start : j + 1 - start] = (
            cash + path + np.r_[0, np.cumsum(div[i + 2 : j + 1] @ units)]
        )
        cash = v[j - start] - path[-1]
    return v


def main():
    days, p, names, adj, raw, div = data()
    targets = engine.targets(list(days), p)
    q = pd.to_datetime(days).quarter
    quarters = np.flatnonzero(q[1:] != q[:-1]) + 1
    risk = adj.pct_change(fill_method=None).rolling(126).std()
    mom = adj.shift(21) / adj.shift(252) - 1
    scores = {
        "trend": mom,
        "adjusted": mom / risk,
        "defensive": -risk,
        "breakout": adj / adj.rolling(252).max(),
    }
    breadth = (adj > adj.rolling(200).mean()).sum(axis=1) / adj.rolling(
        200
    ).mean().count(axis=1).clip(lower=1)
    gates = {
        "always": np.ones(len(p)),
        "filtered": targets >= 0.75,
        "daily": targets >= 0.75,
        "breadth": (breadth >= 0.4).to_numpy(),
        "joint": (breadth >= 0.4).to_numpy() & (targets >= 0.75),
    }
    schedules = {
        k: quarters
        if k in ("always", "filtered")
        else np.union1d(quarters, np.flatnonzero(np.diff(g)) + 1)
        for k, g in gates.items()
    }
    events = np.unique(np.concatenate(list(schedules.values())))
    ranks = {
        k: {
            i: v.iloc[i].reset_index(drop=True).dropna().nlargest(5).index.to_numpy()
            for i in events
        }
        for k, v in scores.items()
    }
    report = {}
    for a, b in [
        ("2016", "2022"),
        ("2022", "2025"),
        ("2025", "2027"),
        ("2016", "2027"),
    ]:
        start, end = days.searchsorted([a, b])
        years = (pd.Timestamp(days[end - 1]) - pd.Timestamp(days[start])).days / 365.25

        def metrics(v, years=years):
            return (
                np.array(
                    [
                        (v[-1] / v[0]) ** (1 / years) - 1,
                        min(v / np.maximum.accumulate(v) - 1),
                    ]
                )
                * 100
            )

        for fee in [0.0012, 0.0024]:

            def core(budget, end=end, start=start, fee=fee):
                return engine.books(
                    [], p[:end], start, budget, fee, True, target=targets
                )[0][:, 1]

            ref = metrics(core(10000))
            cases = {"five": ref.tolist()}
            for weight in [0.1, 0.25, 0.5, 1.0]:
                rest = core(10000 * (1 - weight)) if weight < 1 else 0
                for rule, score in scores.items():
                    rank = ranks[rule]
                    rank[start] = (
                        score.iloc[start]
                        .reset_index(drop=True)
                        .dropna()
                        .nlargest(5)
                        .index.to_numpy()
                    )
                    for label, gate in gates.items():
                        v = sleeve(
                            start,
                            end,
                            fee,
                            10000 * weight,
                            rank,
                            gate,
                            raw,
                            div,
                            schedules[label],
                        )
                        cases[f"{rule}-{label}-{weight}"] = metrics(rest + v).tolist()
            report[f"{a}-{b}-{fee}"] = cases
            print(
                a, b, fee, np.round(ref, 2), max(cases.items(), key=lambda x: x[1][0])
            )
    keys = list(report)
    for k in list(report[keys[0]])[1:]:
        delta = np.array([np.subtract(c[k], c["five"]) for c in report.values()])
        if all((r >= 0.5 and d >= 0) or (r >= -0.25 and d >= 2) for r, d in delta[2:6]):
            print("qualified", k, np.round(delta[[0, 6, 7]], 2).tolist())
    (db.DATA_DIR / "backtests" / "pea-mix.json").write_text(
        json.dumps(dict(names=names, last=days[-1], cases=report), indent=2)
    )


if __name__ == "__main__":
    main()
