"""Cross-asset research only. Read market snapshots, never the portfolio database."""

import hashlib
import json
from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
import pandas as pd

from investor.portfolio import psp5_agreement as engine

ROOT = Path("data/backtests/seasons")
PEA = ["PSP5.PA", "PUST.PA", "C50.PA", "PAEJ.PA"]
US = ["TLT", "IEF", "GLD", "DBC", "TIP"]
FX = "EURUSD=X"
END = "2026-12-16"
FEES = (0.0012, 0.0024)
WINDOWS = [("2016", "2022"), ("2022", "2025"), ("2025", "2027"), ("2016", "2027")]


def load(symbol):
    ROOT.mkdir(exist_ok=True, parents=True)
    file = ROOT / (symbol + ".json")
    if not file.exists():
        url = f"https://query1.finance.yahoo.com/v8/finance/chart/{symbol}?period1=1388534400&period2=1797465600&interval=1d"
        with urlopen(
            Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=30
        ) as f:
            data = f.read()
        json.loads(data)["chart"]["result"][0]
        file.write_bytes(data)
    x = json.loads(file.read_bytes())["chart"]["result"][0]
    assert x["meta"]["currency"] == ("EUR" if symbol in PEA else "USD")
    dates = pd.to_datetime(x["timestamp"], unit="s").normalize()
    p = (
        pd.Series(x["indicators"]["adjclose"][0]["adjclose"], index=dates)
        .loc[:END]
        .dropna()
    )
    assert p.index.is_unique and p.min() > 0 and p.index.is_monotonic_increasing
    if symbol in PEA:
        np.testing.assert_allclose(
            p, pd.Series(x["indicators"]["quote"][0]["close"], index=dates).loc[p.index]
        )
    return p


def inputs():
    df = pd.DataFrame({s: load(s) for s in PEA})
    df = df.loc[load(PEA[0]).index]
    assert not df.isna().any().any()
    us = pd.DataFrame({s: load(s) for s in US}).dropna()
    fx = load(FX).reindex(us.index, method="ffill", tolerance=pd.Timedelta("5D"))
    assert not fx.isna().any()
    # Do not let a close in New York influence that day's Paris signal.
    lag = us.reindex(
        df.index - pd.Timedelta("1D"), method="ffill", tolerance=pd.Timedelta("6D")
    )
    assert not lag.isna().any().any()
    lag.index = df.index
    return df, lag, us.div(fx, axis=0)


def stats(v, years):
    r = np.diff(v) / v[:-1]
    return np.array(
        [
            (v[-1] / v[0]) ** (1 / years) - 1,
            min(v / np.maximum.accumulate(v) - 1),
            r.std(ddof=1) * np.sqrt(252),
            r.mean() / r.std(ddof=1) * np.sqrt(252) if r.std() else 0,
        ]
    )


def period(index, a, b):
    i, j = index.searchsorted(
        [
            pd.Timestamp(a + "-01-01") if len(a) == 4 else pd.Timestamp(a),
            pd.Timestamp(b + "-01-01") if len(b) == 4 else pd.Timestamp(b),
        ]
    )
    return i, j, (index[j - 1] - index[i]).days / 365.25


def events(index, freq):
    key = index.year * 12 + index.month - 1
    return np.flatnonzero(np.diff(key // freq)) + 1


def ledger(p, i, j, fee, weights, signals, whole=True, delay=1):
    """Cash ledger. No trade if target unchanged within five percentage points."""
    orders = np.r_[i, signals[(signals > i) & (signals < j - delay)]] + delay
    v = np.full(j - i, 10000.0)
    units = np.zeros(p.shape[1])
    cash = 10000.0
    for at, stop in zip(orders, [*orders[1:], j], strict=True):
        t = at - delay
        w = weights[t]
        prior = p[t] * units
        if t == i or abs(w - prior / (cash + prior.sum())).sum() >= 0.05:
            old = p[at] * units
            nav = old.sum() + cash
            net = nav
            for _ in range(6):
                net = nav - fee * abs(w * net - old).sum()
            new = w * net / p[at]
            if whole:
                new = np.floor(new + 1e-10)
            trade = (new - units) * p[at]
            cash -= trade.sum() + fee * abs(trade).sum()
            assert cash >= -1e-6 and min(new) >= 0
            units = new
        v[at - i : stop - i] = cash + p[at:stop] @ units
    return v


def parity(prices):
    cov = np.cov(np.diff(np.log(prices), axis=0), rowvar=False)
    cov += 1e-9 * np.eye(len(cov))
    x = 1 / np.sqrt(np.diag(cov))
    for _ in range(32):
        for k in range(len(x)):
            a = cov[k, k]
            b = cov[k] @ x - a * x[k]
            x[k] = 2 / (b + np.sqrt(b * b + 4 * a))
    w = x / x.sum()
    rc = w * (cov @ w)
    assert np.ptp(rc) < 1e-4 * rc.mean()
    return w


def outside(us):
    # US close calendar, synthetic total-return units marked in EUR.
    stock = load("SPY")
    fx = load(FX).reindex(us.index, method="ffill")
    df = us.copy()
    df.insert(0, "SPY", stock.reindex(us.index) / fx)
    df = df.dropna()
    p = df.values
    sig = events(df.index, 3)
    rules = {
        k: np.tile(w, (len(df), 1))
        for k, w in {
            "seasons": [0.30, 0.40, 0.15, 0.075, 0.075, 0],
            "permanent": [0.25, 0.25, 0, 0.25, 0, 0],
            "balanced": [0.60, 0, 0.40, 0, 0, 0],
            "inflation": [0.30, 0.20, 0.10, 0.10, 0.10, 0.20],
            "stock": [1, 0, 0, 0, 0, 0],
        }.items()
    }
    rp = np.zeros_like(p)
    for i in np.union1d(sig, [period(df.index, a, b)[0] for a, b in WINDOWS]):
        if i >= 252:
            rp[i] = parity(p[i - 252 : i + 1])
    rules["risk_parity"] = rp
    result = {}
    for a, b in WINDOWS:
        i, j, y = period(df.index, a, b)
        result[a + b] = {
            name: stats(ledger(p, i, j, 0.0012, w, sig, False), y).tolist()
            for name, w in rules.items()
        }
    return result


def targets(df):
    return np.array(
        [engine.targets(df.index.strftime("%Y-%m-%d").tolist(), p) for p in df.values.T]
    )


def rules(df, lag):
    p = df.values
    base, nas, euro, asia = targets(df)
    ones = np.ones(len(p))
    # Separate accounts, no cross-financing.
    for name, w in {"five": base, "passive": ones}.items():
        yield name, [(0, 1, w)]
    for asset, own in enumerate([nas, euro, asia], 1):
        for size in [0.25, 0.5, 0.75, 1.0]:
            for label, w in {
                "own": own,
                "shared": base,
                "consensus": np.minimum(base, own),
                "average": (base + own) / 2,
            }.items():
                yield (
                    f"dual{asset}/{label}/{size}",
                    [(0, 1 - size, base), (asset, size, w)],
                )
    for size in [0.25, 0.50, 0.75, 1.0]:
        for label, other in {
            "own": [nas, euro, asia],
            "shared": [base] * 3,
            "minimum": [np.minimum(base, x) for x in [nas, euro, asia]],
        }.items():
            yield (
                f"global/{label}/{size}",
                [(0, 1 - size, base)]
                + [(k + 1, size / 3, w) for k, w in enumerate(other)],
            )
    for n in [63, 126, 252]:
        inflation = ((lag.TIP / lag.IEF).pct_change(n) > 0).astype(int) + (
            lag.DBC.pct_change(n) > 0
        ).astype(int)
        growth = (df.iloc[:, 0].pct_change(n) > 0).astype(int) + (
            df.iloc[:, 2].pct_change(n) > 0
        ).astype(int)
        rates = lag.TLT.pct_change(n) > 0
        stress = (growth == 0) | ((inflation == 2) & ~rates)
        for floor in [0.25, 0.5, 0.75]:
            for label, mask in {
                "macro": stress,
                "growth": growth == 0,
                "rates": ~rates & (inflation == 2),
            }.items():
                scale = np.where(mask, floor, 1.0)
                for frac in [0, 0.5, 1.0]:
                    yield (
                        f"regime/{label}/{n}/{floor}/{frac}",
                        [(0, 1 - frac, base * scale), (1, frac, base * scale)],
                    )
        for freq in [1, 3]:
            sig = events(df.index, freq)
            # Compute every day needed for fresh starts, including rolling monthly trials.
            marks = events(df.index, 1)
            rp = np.zeros_like(p)
            for i in marks[marks >= n]:
                rp[i] = parity(p[i - n : i + 1])
            mom = df.pct_change(n).fillna(0).values
            vol = df.pct_change().rolling(n).std().fillna(1).values
            for label, w in {
                "risk": rp,
                "top2": (np.argsort(np.argsort(-mom, axis=1), axis=1) < 2) / 2,
                "ratio": (np.argsort(np.argsort(-mom / vol, axis=1), axis=1) < 2) / 2,
                "inverse": (1 / vol) / (1 / vol).sum(axis=1, keepdims=True),
            }.items():
                for gate, scale in {
                    "trend": (mom > 0),
                    "macro": np.where(stress, 0.25, 1.0)[:, None],
                    "five": base[:, None],
                    "none": 1,
                }.items():
                    yield f"rotation/{label}/{n}/{freq}/{gate}", (w * scale, sig)


def evaluate(df, candidates, a, b, fee, delay=1, capital=10000):
    i, j, y = period(df.index, a, b)
    p = df.values
    cache = {}
    out = {}
    for name, r in candidates.items():
        if isinstance(r, tuple):
            v = ledger(p, i, j, fee, *r, delay=delay)
        else:
            v = np.zeros(j - i)
            for k, share, w in r:
                if share == 0:
                    continue
                key = (k, share, id(w))
                if key not in cache:
                    w = w[:j]
                    if delay == 2:
                        w = np.r_[w[0], w[:-1]]
                    path = engine.books(
                        [],
                        p[:j, k],
                        i + delay - 1,
                        capital * share,
                        fee,
                        True,
                        target=w,
                    )[0][:, 1]
                    cache[key] = np.r_[np.full(delay - 1, capital * share), path]
                v += cache[key]
        out[name] = stats(v, y).tolist()
    return out


def passes(m, k):
    r, d = np.subtract(m[k], m["five"])[:2]
    return bool((r >= 0.005 and d >= 0) or (r >= -0.0025 and d >= 0.02))


def main():
    df, lag, us = inputs()
    candidates = dict(rules(df, lag))
    train = evaluate(df, candidates, *WINDOWS[0], FEES[0])

    def score(k):
        r, d = np.subtract(train[k], train["five"])[:2]
        return r + min(0, d) + 0.25 * max(0, d)

    finalists = ["five", "passive"]
    for family in sorted({k.split("/")[0] for k in candidates if "/" in k}):
        finalists.append(
            max((k for k in train if k.startswith(family + "/")), key=score)
        )
    print("Fixed", len(train), finalists, flush=True)
    subset = {k: candidates[k] for k in finalists}
    trials = {}
    for a, b in WINDOWS:
        for fee in FEES:
            trials[f"{a}-{b}-{fee}"] = evaluate(df, subset, a, b, fee)
    for k in finalists:
        print(
            k,
            np.round(
                np.array([m[k][:2] for m in list(trials.values())[::2]]) * 100, 2
            ).tolist(),
            sum(passes(m, k) for m in list(trials.values())[2:6]),
            flush=True,
        )
    other = outside(us)
    print(
        "outside",
        [
            (k, np.round(np.array(v[:2]) * 100, 2).tolist())
            for k, v in other["20162027"].items()
        ],
        flush=True,
    )
    rolling = {}
    for n in [3, 5]:
        for a in pd.date_range(
            "2016-01-01", df.index[-1] - pd.DateOffset(years=n), freq="MS"
        ):
            b = a + pd.DateOffset(years=n)
            rolling[str(a.date()) + "_" + str(n)] = evaluate(
                df, subset, str(a.date()), str(b.date()), FEES[0]
            )
    extra = {}
    for a, b in [
        ("2020-02-01", "2020-04-01"),
        ("2022", "2023"),
        ("2025-02-01", "2025-05-01"),
    ]:
        extra[a] = evaluate(df, subset, a, b, FEES[0])
    extra["delay"] = evaluate(df, subset, "2016", "2027", FEES[0], delay=2)
    hashes = {
        s: hashlib.sha256((ROOT / (s + ".json")).read_bytes()).hexdigest()
        for s in [*PEA, *US, FX, "SPY"]
    }
    (ROOT / "results.json").write_text(
        json.dumps(
            dict(
                hashes=hashes,
                train=train,
                trials=trials,
                outside=other,
                rolling=rolling,
                extra=extra,
            ),
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
