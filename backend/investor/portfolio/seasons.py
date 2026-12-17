"""USD total-return funds marked in EUR. Separate from the user's asset library."""

import json
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from io import BytesIO
from pathlib import Path
from tempfile import NamedTemporaryFile
from threading import Lock
from typing import Literal

import httpx
import numpy as np
import pandas as pd
from fastapi import HTTPException
from pydantic import BaseModel, Field

from investor import db
from investor.portfolio.statistics import curve_metrics

SYMBOLS = ("SPY", "TLT", "IEF", "GLD", "DBC", "TIP")
MIX = np.array([0.30, 0.40, 0.15, 0.075, 0.075, 0])
LOCK = Lock()
PERIODS = {
    "full": ("2008-01-01", None),
    "study": ("2016-01-01", "2026-12-16"),
    "credit": ("2007-10-01", "2009-03-31"),
    "covid": ("2020-02-01", "2020-03-31"),
    "rates": ("2022-01-01", "2022-12-31"),
}


class SeasonsRequest(BaseModel):
    strategy: Literal["trend", "parity"]
    period: Literal[
        "full", "study", "credit", "covid", "rates", "1", "3", "5", "10"
    ] = "full"
    capital: float = Field(default=10000, ge=1, le=1e12, allow_inf_nan=False)
    fee: float = Field(default=0.0012, ge=0, le=0.1, allow_inf_nan=False)
    refresh: bool = False
    seed: int | None = Field(default=None, ge=0, le=2**32 - 1)


def parse(files):
    fx = pd.read_csv(
        BytesIO(files["ecb.zip"]),
        compression="zip",
        index_col="Date",
        parse_dates=["Date"],
    ).USD.sort_index()
    series = {}
    for s in SYMBOLS:
        item = json.loads(files[s + ".json"])["chart"]["result"][0]
        if item["meta"]["currency"] != "USD" or item["meta"]["symbol"] != s:
            raise ValueError(s)
        series[s] = pd.Series(
            item["indicators"]["adjclose"][0]["adjclose"],
            index=pd.to_datetime(item["timestamp"], unit="s").normalize(),
        )
    usd = pd.DataFrame(series).dropna()
    return usd.div(
        fx.reindex(usd.index, method="ffill", tolerance=pd.Timedelta("6D")), axis=0
    )


def download():
    today = datetime.now(UTC).replace(hour=0, minute=0, second=0, microsecond=0)
    urls = {
        s
        + ".json": f"https://query1.finance.yahoo.com/v8/finance/chart/{s}?period1=915148800&period2={int(today.timestamp())}&interval=1d"
        for s in SYMBOLS
    }
    urls["ecb.zip"] = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.zip"

    def read(key):
        return key, httpx.get(
            urls[key],
            timeout=20,
            headers={"User-Agent": "Mozilla/5.0"},
            follow_redirects=True,
        ).raise_for_status().content

    with ThreadPoolExecutor(4) as pool:
        return parse(dict(pool.map(read, urls))).loc[
            lambda f: f.index < pd.Timestamp(today.date())
        ]


def history(refresh):
    root = db.DATA_DIR
    cache = root / "seasons-eur.csv"
    source = root / "backtests" / "seasons" / "long"
    with LOCK:
        try:
            if cache.exists() and not refresh:
                frame = pd.read_csv(cache, index_col=0, parse_dates=True)
            else:
                files = [s + ".json" for s in SYMBOLS] + ["ecb.zip"]
                if not refresh and all((source / f).exists() for f in files):
                    frame = parse({f: (source / f).read_bytes() for f in files})
                else:
                    frame = download()
            if (
                list(frame.columns) != list(SYMBOLS)
                or len(frame) < 4700
                or frame.index[252] > pd.Timestamp("2007-10-01")
                or not frame.index.is_monotonic_increasing
                or not frame.index.is_unique
                or not np.isfinite(frame.values).all()
                or frame.values.min() <= 0
            ):
                raise ValueError("Invalid history")
            if refresh or not cache.exists():
                if (
                    cache.exists()
                    and frame.index[-1]
                    < pd.read_csv(cache, index_col=0, parse_dates=True).index[-1]
                ):
                    raise ValueError("Stale download")
                root.mkdir(parents=True, exist_ok=True)
                with NamedTemporaryFile(dir=root, delete=False, mode="w") as tmp:
                    frame.to_csv(tmp)
                Path(tmp.name).replace(cache)
            return frame
        except Exception as exc:
            raise HTTPException(
                503,
                "Historique multi-actifs indisponible. Vérifiez la connexion puis réessayez. Les données précédentes sont conservées.",
            ) from exc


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
    if np.ptp(rc) >= 1e-4 * rc.mean():
        raise HTTPException(422, "Les contributions au risque ne convergent pas.")
    return w


def sampled_days(frame, seed, years):
    rng = np.random.default_rng(seed)
    n = len(frame) - 1
    days = pd.bdate_range(
        frame.index[-1] + pd.Timedelta(days=1),
        frame.index[-1] + pd.DateOffset(years=years),
    )
    ids = []
    while len(ids) < len(days):
        i = int(rng.integers(n))
        ids.extend(range(i, min(n, i + rng.geometric(1 / 21))))
    return days, np.asarray(ids[: len(days)])


def scenario(frame, seed, years):
    days, ids = sampled_days(frame, seed, years)
    r = np.diff(np.log(frame.values), axis=0)
    path = frame.values[-1] * np.exp(r[ids[: len(days)]].cumsum(axis=0))
    return pd.concat(
        [frame.tail(253), pd.DataFrame(path, index=days, columns=frame.columns)]
    )


def run(frame, request):
    source_end = frame.index[-1].date().isoformat()
    if request.seed is not None:
        if request.period not in ("1", "3", "5", "10"):
            raise HTTPException(422, "Durée de simulation invalide.")
        frame = scenario(frame, request.seed, int(request.period))
        start = 252
    else:
        if request.period in PERIODS:
            since, until = PERIODS[request.period]
            if until and frame.index[-1] < pd.Timestamp(until) - pd.Timedelta("4D"):
                raise HTTPException(422, "La période demandée est incomplète.")
            frame = frame.loc[:until]
        else:
            since = frame.index[-1] - pd.DateOffset(years=int(request.period))
        start = frame.index.searchsorted(since)
    if start < 252 or len(frame) <= start + 1:
        raise HTTPException(422, "Historique insuffisant pour cette période.")
    p = frame.values
    days = frame.index.strftime("%Y-%m-%d").tolist()
    q = frame.index.quarter
    signals = np.flatnonzero(q[1:] != q[:-1]) + 1
    signals = np.r_[start, signals[(signals > start) & (signals < len(p) - 1)]]
    units = np.zeros(len(SYMBOLS))
    cash = request.capital
    curve = np.full(len(p) - start, cash, dtype=float)
    reviews = []
    invested = np.zeros_like(curve)
    turnover = 0.0
    entered = False
    for t, stop in zip(signals, np.r_[signals[1:] + 1, len(p)], strict=True):
        w = (
            parity(p[t - 252 : t + 1])
            if request.strategy == "parity"
            else MIX * (p[t] > p[t - 199 : t + 1].mean(axis=0))
        )
        prior = p[t] * units
        at = t + 1
        cost = 0.0
        trade = (
            bool(w.any())
            if t == start
            else abs(w - prior / (cash + prior.sum())).sum() >= 0.05
        )
        if trade:
            old = p[at] * units
            nav = old.sum() + cash
            net = nav
            for _ in range(16):
                net = nav - request.fee * abs(net * w - old).sum()
            volume = abs(net * w - old).sum()
            if entered:
                turnover += volume / nav
            entered = entered or volume > 0
            cost = nav - net
            units = net * w / p[at]
            cash = max(0.0, net * (1 - w.sum()))
        segment = slice(at - start, stop - start)
        invested[segment] = p[at:stop] @ units
        curve[segment] = cash + invested[segment]
        reviews.append(
            dict(
                signal=days[t],
                execution=days[at] if trade else None,
                weights=w.tolist(),
                fee=float(cost),
            )
        )
    passive = curve.copy()
    passive[1:] = (
        request.capital / (1 + request.fee) * p[start + 1 :, 0] / p[start + 1, 0]
    )
    return report(
        frame.index[start:],
        curve,
        passive,
        invested,
        reviews,
        turnover,
        float(request.capital - passive[1]),
        np.ones_like(passive),
        units * p[-1],
        cash,
        SYMBOLS,
        source_end,
    )


def report(
    dates,
    curve,
    passive,
    invested,
    reviews,
    turnover,
    benchmark_fee,
    benchmark_exposure,
    holdings,
    cash,
    symbols,
    source_end,
):
    years = (dates[-1] - dates[0]).days / 365.25
    capital = curve[0]
    durations = np.diff(dates[1:]).astype("timedelta64[D]").astype(float)
    exposure = (
        float(np.average(invested[1:-1] / curve[1:-1], weights=durations))
        if durations.size
        else None
    )
    # Three-month anniversaries from the first signal, as in validation.
    boundaries = [0]
    while True:
        at = dates.searchsorted(dates[0] + pd.DateOffset(months=3 * len(boundaries)))
        if at >= len(dates):
            break
        boundaries.append(at)
    reference_returns = passive[1:] / passive[:-1] - 1
    reference_q = passive[boundaries[1:]] / passive[boundaries[:-1]] - 1

    def metrics(v, benchmark=False):
        row = curve_metrics(
            v, v[1:] / v[:-1] - 1, reference_returns, years, 252, benchmark=benchmark
        )
        quarters = v[boundaries[1:]] / v[boundaries[:-1]] - 1
        return dict(
            **row,
            total=float(v[-1]),
            performance=row["total_return"],
            drawdown=row["max_drawdown"],
            cost_eur=benchmark_fee if benchmark else sum(r["fee"] for r in reviews),
            annual_turnover=0.0 if benchmark else float(turnover / years),
            market_exposure=(
                float(np.average(benchmark_exposure[1:-1], weights=durations))
                if durations.size
                else None
            )
            if benchmark
            else exposure,
            positive_quarters=int((quarters > 0).sum()),
            winning_quarters=int((quarters > reference_q).sum()),
            worst_quarter=float(quarters.min()) if quarters.size else None,
        )

    return dict(
        source_end=source_end,
        days=dates.strftime("%Y-%m-%d").tolist(),
        completed_quarters=len(reference_q),
        strategy=metrics(curve),
        benchmark=metrics(passive, True),
        equity=(curve / capital * 100).tolist(),
        reference=(passive / capital * 100).tolist(),
        reviews=reviews,
        weights=(holdings / curve[-1]).tolist(),
        cash=float(cash),
        symbols=symbols,
    )
