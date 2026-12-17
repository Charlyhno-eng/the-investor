"""GEL and six EUR equities. Signals use adjusted closes, orders use raw closes."""

from typing import Literal

import numpy as np
import pandas as pd
from fastapi import HTTPException
from pydantic import BaseModel, Field

from investor import db
from investor.assets.comparison import INDEX
from investor.imports.catalog import GEORGIAN_LARI_ID
from investor.portfolio import seasons
from investor.portfolio.reversion import daily_regression
from investor.portfolio.validation import rebalance
from investor.portfolio.volatility import converted, observations, reference

STOCKS = ("AI.PA", "SU.PA", "ASML.AS", "SAF.PA", "HO.PA", "TTE.PA")
SYMBOLS = ("GEL", *STOCKS)


class LariRequest(BaseModel):
    whole_shares: bool = True
    period: Literal["1", "3", "5", "10"] = "5"
    capital: float = Field(default=10000, ge=1, le=1e12, allow_inf_nan=False)
    fee: float = Field(default=0.005, ge=0, le=0.1, allow_inf_nan=False)
    seed: int | None = Field(default=None, ge=0, le=2**32 - 1)


def history():
    with db.connect() as conn:
        euro = reference(conn, "EURUSD=X")
        index = converted(reference(conn, INDEX), None, euro)
        if not index:
            raise HTTPException(422, "Historique S&P 500 en euros indisponible.")
        gel = converted(
            observations(conn, {"id": GEORGIAN_LARI_ID}),
            None,
            euro,
        )
        if not gel:
            raise HTTPException(
                422, "Cours du lari ou change EUR/USD manquant dans la bibliothèque."
            )
        columns = {}
        for symbol in STOCKS:
            key = "yf-" + symbol.lower()
            adj = observations(conn, {"id": key})
            raw = dict(
                conn.execute(
                    "SELECT date,value FROM price_observations WHERE asset_id=? AND value>0",
                    (key,),
                )
            )
            if not adj or not raw:
                raise HTTPException(
                    422, f"Cours manquants pour {symbol}. Actualisez la bibliothèque."
                )
            columns[symbol] = raw
            columns["adj" + symbol] = adj
            columns["div" + symbol] = dict(
                conn.execute(
                    "SELECT date,amount FROM dividends WHERE asset_id=?", (key,)
                )
            )
    frame = pd.DataFrame(columns).sort_index()
    frame.index = pd.to_datetime(frame.index)
    fx = pd.Series(gel).sort_index()
    fx.index = pd.to_datetime(fx.index)
    frame["GEL"] = fx.reindex(
        frame.index, method="ffill", tolerance=pd.Timedelta(days=7)
    )
    benchmark = pd.Series(index).sort_index()
    benchmark.index = pd.to_datetime(benchmark.index)
    frame[INDEX] = benchmark.reindex(
        frame.index, method="ffill", tolerance=pd.Timedelta(days=7)
    )
    return frame


def targets(previous_state, scores):
    z = np.asarray(scores, dtype=float)
    # +1 = trimmed, -1 = reinforced. Missing scores preserve the state.
    state = np.array(previous_state, dtype=int)
    state[((state == 1) & (z <= 0)) | ((state == -1) & (z > 1))] = 0
    state[z < -1.5] = -1
    state[z >= 2] = 1
    stocks = np.choose(state + 1, [0.175, 0.125, 0.0625])
    stocks /= max(1.0, stocks.sum())
    return state, np.r_[max(0.0, 1 - stocks.sum()), stocks]


def allocate(old, cash, prices, weights, fee, whole_shares=True, trim=None):
    nav = float(old.sum() + cash)
    if trim is None:
        values, _, _, _ = rebalance(old, cash, weights, fee)
        units = values / prices
    else:
        units = old / prices
        units[1:] = np.where(
            trim, np.minimum(units[1:], nav * weights[1:] / prices[1:]), units[1:]
        )
    if whole_shares:
        units[1:] = np.floor(units[1:] + 1e-10)
    # Rounding and the GEL order affect fees, hence the post-fee stock caps.
    for _ in range(32):
        stocks = units[1:] * prices[1:]
        volume = float(abs(stocks - old[1:]).sum())
        balance = nav - stocks.sum() - volume * fee - old[0]
        change = balance / (1 + fee if balance >= 0 else 1 - fee)
        units[0] = max(0, old[0] + change) / prices[0]
        volume += abs(change)
        caps = (nav - volume * fee) * weights[1:]
        excess = stocks > caps + nav * 1e-12
        if trim is not None:
            excess &= trim
        if not excess.any():
            return units, 0.0, float(volume * fee), float(volume / nav)
        limit = caps[excess] / prices[1:][excess]
        units[1:][excess] = np.floor(limit) if whole_shares else limit
    raise HTTPException(422, "Impossible de respecter les plafonds après frais.")


def run(history_frame, request):
    adj_cols = ["adj" + s for s in STOCKS]
    div_cols = ["div" + s for s in STOCKS]
    frame = history_frame.dropna(subset=[*SYMBOLS, *adj_cols])
    if frame.empty:
        raise HTTPException(422, "Aucune clôture commune aux sept actifs.")
    source_end = frame.index[-1]
    benchmark = frame[INDEX].to_numpy(dtype=float)
    years = int(request.period)
    first = (
        0
        if request.seed is not None
        else int(frame.index.searchsorted(source_end - pd.DateOffset(years=years)))
    )
    if not np.all(np.isfinite(benchmark[first:]) & (benchmark[first:] > 0)):
        raise HTTPException(422, "Historique S&P 500 incomplet sur cette période.")
    dates = frame.index
    prices = frame[list(SYMBOLS)].to_numpy(dtype=float)
    adjusted = frame[adj_cols].to_numpy(dtype=float)
    # Include any dividends credited between two common closes.
    cumulative = history_frame[div_cols].fillna(0).cumsum().loc[dates]
    payouts = cumulative.diff().fillna(0).to_numpy(dtype=float)
    if request.seed is not None:
        if len(frame) < 2:
            raise HTTPException(422, "Historique insuffisant pour la simulation.")
        days, ids = seasons.sampled_days(frame, request.seed, years)

        def extend(a):
            path = a[-1] * np.cumprod((a[1:] / a[:-1])[ids], axis=0)
            return np.vstack((a, path))

        start = len(frame) - 1
        dates = dates.append(days)
        yields = payouts[1:] / prices[:-1, 1:]
        prices = extend(prices)
        payouts = np.vstack((payouts, yields[ids] * prices[start:-1, 1:]))
        adjusted = extend(adjusted)
        benchmark = extend(benchmark[:, None])[:, 0]
    else:
        start = first
    if (
        start < 501
        or dates[start] - pd.DateOffset(years=3) < dates[0]
        or start + 1 >= len(dates)
    ):
        raise HTTPException(
            422,
            "Historique commun insuffisant. Il faut trois ans avant la période choisie.",
        )
    if request.seed is None:
        # A missing quote on another exchange must not shorten a stock's window.
        models = []
        for col in adj_cols:
            series = history_frame[col].dropna()
            model = daily_regression(series.to_numpy()[:, None], series.index.date)
            models.append((model, series.index.get_indexer(dates)))

        def scores(t):
            return [model(indices[t])[0] for model, indices in models]
    else:
        scores = daily_regression(adjusted, dates.date)
    curve = np.full(len(dates) - start, request.capital, dtype=float)
    passive = request.capital * (benchmark[start:] / benchmark[start])
    invested = np.zeros_like(curve)
    units = np.zeros(7)
    cash = request.capital
    previous_state = np.zeros(6, dtype=int)
    fx_fees = 0.0
    turnover = 0.0
    reviews = []
    for t in range(start, len(dates) - 1):
        at = t + 1
        i = at - start
        z = scores(t)
        state, weights = targets(previous_state, z)
        cash += float(units[1:] @ payouts[at])
        reset = t == start or not np.array_equal(previous_state, state)
        trim = units[1:] * prices[t, 1:] > curve[i - 1] * (weights[1:] + 1e-10)
        if reset or trim.any():
            units, cash, fee, turn = allocate(
                units * prices[at],
                cash,
                prices[at],
                weights,
                request.fee,
                request.whole_shares,
                None if reset else trim,
            )
            if t != start:
                turnover += turn
            triggers = [
                f"{s} {v:+.2f} σ"
                for s, v, a, b in zip(STOCKS, z, previous_state, state, strict=True)
                if a != b
            ]
            if not reset:
                triggers = [
                    f"{s} · plafond" for s, hit in zip(STOCKS, trim, strict=True) if hit
                ]
            reviews.append(
                dict(
                    signal=dates[t].date().isoformat(),
                    execution=dates[at].date().isoformat() if turn else None,
                    weights=weights.tolist(),
                    fee=fee,
                    triggers=triggers,
                )
            )
            previous_state = state
        elif cash > 0:
            converted_cash = cash / (1 + request.fee)
            fx_fees += cash - converted_cash
            turnover += converted_cash / (cash + units @ prices[at])
            units[0] += converted_cash / prices[at, 0]
            cash = 0.0
        invested[i] = units @ prices[at]
        curve[i] = cash + invested[i]
    result = seasons.report(
        dates[start:],
        curve,
        passive,
        invested,
        reviews,
        turnover,
        0.0,
        np.ones_like(passive),
        units * prices[-1],
        cash,
        SYMBOLS,
        source_end.date().isoformat(),
    )
    result["strategy"]["cost_eur"] += float(fx_fees)
    result["scores"] = scores(len(dates) - 1)
    result["next_weights"] = targets(previous_state, result["scores"])[1].tolist()
    return result
