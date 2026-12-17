"""Non-investable US proxies in EUR, including the pre-ETF Paris period."""

import json
from urllib.request import Request, urlopen

import numpy as np
import pandas as pd
from study_pea_seasons import (
    END,
    ROOT,
    US,
    engine,
    events,
    ledger,
    parity,
    period,
    stats,
)

LONG = ROOT / "long"


def fetch(file, url):
    if not file.exists():
        with urlopen(
            Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=30
        ) as resp:
            file.write_bytes(resp.read())


def prices(symbol):
    file = LONG / (symbol + ".json")
    fetch(
        file,
        f"https://query1.finance.yahoo.com/v8/finance/chart/{symbol}?period1=915148800&period2=1797465600&interval=1d",
    )
    x = json.loads(file.read_bytes())["chart"]["result"][0]
    return pd.Series(
        x["indicators"]["adjclose"][0]["adjclose"],
        index=pd.to_datetime(x["timestamp"], unit="s").normalize(),
    ).loc[:END]


def main():
    LONG.mkdir(exist_ok=True, parents=True)
    fetch(
        LONG / "ecb.zip", "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.zip"
    )
    fx = pd.read_csv(
        LONG / "ecb.zip", index_col="Date", parse_dates=["Date"]
    ).USD.sort_index()
    data = pd.DataFrame({s: prices(s) for s in ["SPY", "QQQ", *US]})
    eur = data.div(
        fx.reindex(data.index, method="ffill", tolerance=pd.Timedelta("6D")), axis=0
    )
    assert eur.SPY.notna().all()
    pair = eur[["SPY", "QQQ"]].dropna()
    base = engine.targets(pair.index.strftime("%Y-%m-%d").tolist(), pair.SPY.values)
    sigma = pair.pct_change().rolling(63).std()
    adjusted = base * (sigma.SPY / sigma.QQQ).clip(upper=1).fillna(0).to_numpy()
    full = eur[["SPY", *US]].dropna()
    mix = np.array([0.30, 0.40, 0.15, 0.075, 0.075, 0])
    fixed = np.tile(mix, (len(full), 1))
    rising = (full.SPY.pct_change(126) > 0).astype(int)
    inflation = ((full.TIP / full.IEF).pct_change(126) > 0).astype(int)
    states = 2 * rising + inflation
    allocation = np.array(
        [
            [0.1, 0.4, 0.25, 0.15, 0, 0.1],
            [0.1, 0, 0.1, 0.3, 0.2, 0.3],
            [0.6, 0.15, 0.15, 0.1, 0, 0],
            [0.4, 0, 0.1, 0.1, 0.2, 0.2],
        ]
    )
    adaptive = allocation[states]
    trend = fixed * (full > full.rolling(200).mean()).to_numpy()
    result = {}
    for a, b in [
        ("2000", "2003"),
        ("2003", "2007"),
        ("2007-10-01", "2009-04-01"),
        ("2008", "2009"),
        ("2020-02-01", "2020-04-01"),
        ("2022", "2023"),
        ("2008", "2016"),
        ("2016", "2027"),
        ("2008", "2027"),
    ]:
        i, j, y = period(pair.index, a, b)
        table = {}
        for name, k, w in [
            ("five", 0, base),
            ("nasdaq", 1, base),
            ("relative", 1, adjusted),
            ("passive", 0, np.ones_like(base)),
        ]:
            path = engine.books(
                [], pair.values[:j, k], i, 10000, 0.0012, False, target=w
            )[0][:, 1]
            table[name] = [path[-1] / path[0] - 1, *stats(path, y)]
        if a >= "2007":
            i, j, y = period(full.index, a, b)
            sig = events(full.index, 3)
            rp = np.zeros_like(fixed)
            for t in np.r_[i, sig[(sig > i) & (sig < j)]]:
                rp[t] = parity(full.values[t - 252 : t + 1])
            for name, w in [
                ("seasons", fixed),
                ("seasonsTrend", trend),
                ("regimes", adaptive),
                ("parity", rp),
            ]:
                path = ledger(full.values, i, j, 0.0012, w, sig, False)
                table[name] = [path[-1] / path[0] - 1, *stats(path, y)]
        result[a + "_" + b] = table
        print(
            a,
            b,
            {
                k: np.round(np.array(v)[[0 if y < 3 else 1, 2]] * 100, 2).tolist()
                for k, v in table.items()
            },
        )
    (ROOT / "stress.json").write_text(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
