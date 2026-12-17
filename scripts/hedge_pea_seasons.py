"""Exploratory transfer from US proxy training to actual Paris-listed instruments."""

import json

import numpy as np
import pandas as pd
from stress_pea_seasons import LONG, prices
from study_pea_seasons import FEES, ROOT, WINDOWS, engine, evaluate, inputs, passes


def policies(df, lag):
    base = engine.targets(df.index.strftime("%Y-%m-%d").tolist(), df.iloc[:, 0].values)
    yield "five", [(0, 1, base)]
    std = df.pct_change().rolling(63).std()
    relative = (std.iloc[:, 0] / std.iloc[:, 1]).clip(upper=1).fillna(0).to_numpy()
    s = df.iloc[:, 0]
    for n in [63, 126, 200]:
        weak = s < s.rolling(n).mean()
        bonds = lag.TLT.pct_change(n) > 0
        gold = lag.GLD.pct_change(n) > 0
        spread = (lag.TLT / lag.IEF).pct_change(n) > 0
        distress = s / s.rolling(252).max() < 0.9
        masks = {
            "haven": weak & (bonds | gold),
            "double": weak & bonds & gold,
            "curve": weak & spread,
            "deep": weak & distress,
            "either": weak & (distress | (gold & bonds)),
        }
        for name, mask in masks.items():
            for exit_days in [1, 21]:
                active = False
                flags = []
                rebound = s > s.rolling(exit_days).mean()
                for bad, up in zip(mask, rebound, strict=True):
                    if exit_days == 1:
                        active = bad
                    elif up:
                        active = False
                    elif bad:
                        active = True
                    flags.append(active)
                for floor in [0, 0.5]:
                    w = base * np.where(flags, floor, 1.0)
                    for frac in [0, 0.5, 1.0]:
                        yield (
                            f"{name}/{n}/{exit_days}/{floor}/{frac}",
                            [(0, 1 - frac, w), (1, frac, w * relative)],
                        )


def main():
    fx = pd.read_csv(
        LONG / "ecb.zip", index_col="Date", parse_dates=["Date"]
    ).USD.sort_index()
    us = (
        pd.DataFrame({s: prices(s) for s in ["SPY", "QQQ", "TLT", "GLD", "IEF"]})
        .dropna()
        .loc[:"2015"]
    )
    proxies = us[["SPY", "QQQ"]].div(fx.reindex(us.index, method="ffill"), axis=0)
    rules = dict(policies(proxies, us.shift(1)))
    train = [
        evaluate(proxies, rules, a, b, fee)
        for a, b in [("2007", "2016"), ("2007", "2010"), ("2010", "2016")]
        for fee in FEES
    ]

    def score(k):
        delta = np.array([np.subtract(m[k], m["five"]) for m in train])
        return np.min(delta[:, 0] + 0.5 * delta[:, 1])

    keys = ["five"] + [
        max((k for k in rules if k.startswith(f + "/")), key=score)
        for f in ["haven", "double", "curve", "deep", "either"]
    ]
    df, lag, _ = inputs()
    selected = {k: v for k, v in policies(df, lag) if k in keys}
    trials = [evaluate(df, selected, a, b, fee) for a, b in WINDOWS for fee in FEES]
    rolling = {}
    for n in [3, 5]:
        for start in pd.date_range(
            "2016-01-01", df.index[-1] - pd.DateOffset(years=n), freq="MS"
        ):
            end = start + pd.DateOffset(years=n)
            rolling[str(start.date()) + "_" + str(n)] = evaluate(
                df, selected, str(start.date()), str(end.date()), FEES[0]
            )
    for k in keys:
        print(
            k,
            np.round(
                np.array([m[k][:2] for m in [train[0], *trials[::2]]]) * 100, 2
            ).tolist(),
            sum(passes(m, k) for m in trials[2:6]),
            sum(passes(m, k) for m in rolling.values()),
        )
    (ROOT / "hedge.json").write_text(
        json.dumps(
            dict(keys=keys, train=train, trials=trials, rolling=rolling), indent=2
        )
    )


if __name__ == "__main__":
    main()
