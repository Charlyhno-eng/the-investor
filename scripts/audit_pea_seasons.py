"""Exploratory extension. Resample paired returns, recompute signals for each path."""

import json
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import pandas as pd
from study_pea_seasons import FEES, ROOT, WINDOWS, engine, evaluate, inputs, passes


def rules(df, lag, selected=None):
    p = df.iloc[:, 0].to_numpy()
    base = engine.targets(df.index.strftime("%Y-%m-%d").tolist(), p)
    out = {"five": [(0, 1, base)], "nasdaq": [(1, 1, base)]}
    returns = df.pct_change()
    for n in [21, 63, 126]:
        if selected and not any(k.split("/")[1] == str(n) for k in selected):
            continue
        sigma = returns.rolling(n).std() * np.sqrt(252)
        down = np.sqrt((returns.clip(upper=0) ** 2).rolling(n).mean() * 504)
        ratio = (sigma.iloc[:, 0] / sigma.iloc[:, 1]).clip(upper=1)
        downside = (down.iloc[:, 0] / down.iloc[:, 1]).clip(upper=1)
        # Growth proxy from cyclical exposures. Inflation proxy from bonds and commodities.
        growth = (df.iloc[:, [0, 2]].pct_change(n).mean(axis=1) > 0).astype(int)
        inflation = (
            ((lag.TIP / lag.IEF).pct_change(n) > 0) & (lag.DBC.pct_change(n) > 0)
        ).astype(int)
        quadrant = growth * 2 + inflation
        for kind, scale in {
            "relative": ratio,
            "down": downside,
            "target": (0.15 / sigma.iloc[:, 1]).clip(upper=1),
            "cycle": quadrant.map({0: 0.5, 1: 0.0, 2: 1.0, 3: 0.75}),
            "cycleRisk": ratio * quadrant.map({0: 0.75, 1: 0.25, 2: 1.0, 3: 0.85}),
        }.items():
            for strength in [0.5, 1.0]:
                w = base * (1 - strength + strength * scale.fillna(0).to_numpy())
                for frac in [0.25, 0.5, 0.75, 1.0]:
                    k = f"{kind}/{n}/{strength}/{frac}"
                    if selected is None or k in selected:
                        out[k] = [(0, 1 - frac, base), (1, frac, w)]
    return out


def init(values, cols, selected):
    global returns, last, names, keys
    returns = np.diff(np.log(values), axis=0)
    last = values[-1]
    names = cols
    keys = selected


def simulate(arg):
    seed, block, scenario = arg
    rng = np.random.default_rng(seed)
    size = 1260 + 1261
    idx = []
    while len(idx) < size:
        start = rng.integers(len(returns))
        idx.extend(range(start, min(start + rng.geometric(1 / block), len(returns))))
    r = returns[idx[:size]].copy()
    if scenario == "neutral":
        r[:, 1] -= np.mean(returns[:, 1] - returns[:, 0])
    path = np.exp(np.cumsum(r, axis=0))
    path = path / path[1260] * last
    dates = pd.bdate_range("2001-01-01", periods=size)
    frame = pd.DataFrame(path, index=dates, columns=names)
    df = frame.iloc[:, :4]
    subset = rules(df, frame.iloc[:, 4:], keys)
    return evaluate(df, subset, str(dates[1260].date()), "2027", FEES[0])


def main():
    df, lag, _ = inputs()
    candidates = rules(df, lag)
    # Downside-sensitive score over two disjoint three-year training blocks and full training.
    train = [
        evaluate(df, candidates, a, b, f)
        for a, b in [("2016", "2019"), ("2019", "2022"), ("2016", "2022")]
        for f in FEES
    ]

    def score(k):
        delta = np.array([np.subtract(m[k], m["five"]) for m in train])
        return (delta[:, 0] + np.minimum(delta[:, 1], 0) * 1.5).min()

    keys = [
        max((k for k in candidates if k.startswith(f + "/")), key=score)
        for f in ["relative", "down", "target", "cycle", "cycleRisk"]
    ]
    print(keys, flush=True)
    subset = {k: candidates[k] for k in ["five", "nasdaq", *keys]}
    tests = [evaluate(df, subset, a, b, fee) for a, b in WINDOWS for fee in FEES]
    for k in subset:
        print(
            k,
            np.round(np.array([m[k][:2] for m in tests[::2]]) * 100, 2).tolist(),
            sum(passes(m, k) for m in tests[2:6]),
            flush=True,
        )
    joint = pd.concat([df, lag], axis=1)
    result = dict(train=train, tests=tests, keys=keys, simulation={})
    with ProcessPoolExecutor(
        5, initializer=init, initargs=(joint.values, joint.columns, keys)
    ) as pool:
        for i, (block, scenario) in enumerate(
            [(21, "historical"), (63, "historical"), (63, "neutral")]
        ):
            args = [(871000 + i * 1000 + n, block, scenario) for n in range(300)]
            sims = list(pool.map(simulate, args, chunksize=5))
            result["simulation"][str(block) + scenario] = sims
            for k in subset:
                delta = np.array([np.subtract(m[k], m["five"])[:2] for m in sims])
                print(
                    block,
                    scenario,
                    k,
                    np.round(delta.mean(axis=0) * 100, 2),
                    sum((delta > 0).all(axis=1)),
                    flush=True,
                )
            (ROOT / "audit.json").write_text(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
