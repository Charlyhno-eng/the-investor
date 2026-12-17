"""Annual equal-weight selection, using the index members at each December close."""

from pathlib import Path

import numpy as np
import pandas as pd
from fastapi import HTTPException
from scipy.optimize import least_squares

from investor.portfolio import seasons
from investor.portfolio.validation import rebalance

INDEX = "^FCHI"
BASE = frozenset(
    "AC AI AIR MT CS BNP EN BVI CAP CA ACA BN DSY FGR ENGI EL ERF ENX RMS KER LR OR MC ML ORA RI PUB RNO SAF SGO SAN SU GLE STLAP STMPA HO TTE URW VIE DG".split()
)
# Undo net annual changes to reconstruct previous December baskets.
MEMBERS = {2025: BASE}
MEMBERS[2024] = BASE - {"FGR", "ENX"} | {"TEP", "EDEN"}
MEMBERS[2023] = MEMBERS[2024] - {"BVI", "AC"} | {"VIV", "ALO"}
MEMBERS[2022] = MEMBERS[2023] - {"EDEN"} | {"WLN"}
MEMBERS[2021] = MEMBERS[2022]


def history():
    return pd.read_csv(
        Path(__file__).with_name("cac40.csv.gz"), index_col=0, parse_dates=True
    )


def estimate(frame, year, window=105):
    # Regress changes in levels normalized to December close. The coefficients
    # then represent end-of-period weights under constant share counts.
    columns = [*sorted(MEMBERS[year]), INDEX]
    prices = frame.loc[str(year), columns]
    if year == 2021:
        prior = pd.read_csv(
            Path(__file__).with_name("cac40_2021.csv.gz"), index_col=0, parse_dates=True
        )
        prices = pd.concat([prior.loc[prior.index < prices.index[0], columns], prices])
    prices = prices.tail(window + 1)
    if len(prices) != window + 1 or not np.isfinite(prices.values).all():
        raise HTTPException(422, "Cours insuffisants pour estimer les poids du CAC 40.")
    changes = (prices / prices.iloc[-1]).diff().iloc[1:].to_numpy() * 10000
    fit = least_squares(
        lambda w: changes[:, :-1] @ w - changes[:, -1],
        np.full(40, 1 / 40),
        bounds=(0, 1),
        loss="soft_l1",
    )
    if not fit.success or fit.x.sum() <= 0:
        raise HTTPException(422, "Estimation des poids du CAC 40 indisponible.")
    return pd.Series(fit.x / fit.x.sum(), index=columns[:-1])


def run(frame, request, *, count=10, momentum=False, window=105):
    source_end = frame.index[-1]
    years = int(request.period)
    if request.seed is not None:
        # Simulated future constituents are frozen at the last known review.
        source = frame.iloc[1:][[INDEX, *sorted(BASE)]]
        days, ids = seasons.sampled_days(source, request.seed, years)
        changes = source.to_numpy()[1:] / source.to_numpy()[:-1]
        path = source.iloc[-1].to_numpy() * np.cumprod(changes[ids], axis=0)
        frame = pd.concat(
            [source, pd.DataFrame(path, index=days, columns=source.columns)]
        )
        start = len(source) - 1
        anchor = max(MEMBERS)
        implied_units = estimate(source, anchor, window) / source.loc[str(anchor)].iloc[
            -1
        ].drop(INDEX)
    else:
        if years > 5:
            raise HTTPException(
                422, "Historique CAC 40 disponible sur cinq ans au maximum."
            )
        start = (
            frame.index.searchsorted(pd.Timestamp(source_end.year - years + 1, 1, 1))
            - 1
        )

    def rank(t):
        year = frame.index[t + 1].year - 1
        right = frame.index.searchsorted(pd.Timestamp(year + 1, 1, 1)) - 1
        left = frame.index.searchsorted(pd.Timestamp(year, 1, 1)) - 1
        members = BASE if request.seed is not None else MEMBERS.get(year)
        if (
            not members
            or left < 0
            or right > t
            or len(members) != 40
            or members.difference(frame.columns)
        ):
            raise HTTPException(422, "Composition annuelle du CAC 40 indisponible.")
        if momentum:
            scores = frame.iloc[right] / frame.iloc[left] - 1
        elif request.seed is None:
            scores = estimate(frame, year, window)
        else:
            scores = implied_units * frame.iloc[right].drop(INDEX)
            scores /= scores.sum()
        return scores.loc[sorted(members)].nlargest(count)

    return annual(frame, request, INDEX, source_end, start, rank)


def annual(frame, request, benchmark, source_end, start, rank):
    dates = frame.index
    symbols = frame.columns.drop(benchmark)
    prices = frame[symbols].to_numpy()
    index = frame[benchmark].to_numpy()[start:]
    if start < 1 or not np.isfinite(frame.values).all() or (frame.values <= 0).any():
        raise HTTPException(422, "Historique annuel incomplet.")
    curve = np.full(len(index), request.capital, dtype=float)
    invested = np.zeros_like(curve)
    cash = request.capital
    units = np.zeros(len(symbols))
    reviews = []
    turnover = 0.0
    for at in range(start + 1, len(dates)):
        t = at - 1
        if t == start or dates[t].year != dates[at].year:
            year = dates[at].year - 1
            ranking = rank(t)
            count = len(ranking)
            top = symbols.get_indexer(ranking.index)
            weights = np.zeros(len(symbols))
            weights[top] = 1 / count
            old = units * prices[at]
            wealth = old.sum() + cash
            values, _, _, _ = rebalance(old, cash, weights, request.fee)
            units = values / prices[at]
            if request.whole_shares:
                units = np.floor(units)
            holdings = units * prices[at]
            volume = float(abs(holdings - old).sum())
            fee = volume * request.fee
            cash = max(0.0, wealth - holdings.sum() - fee)
            if t != start:
                turnover += volume / wealth
            reviews.append(
                dict(
                    signal=dates[t].date().isoformat(),
                    execution=dates[at].date().isoformat(),
                    weights=weights.tolist(),
                    fee=fee,
                    year=year,
                    triggers=[f"{name} {score:.2%}" for name, score in ranking.items()],
                )
            )
        invested[at - start] = units @ prices[at]
        curve[at - start] = invested[at - start] + cash
    return seasons.report(
        dates[start:],
        curve,
        request.capital * index / index[0],
        invested,
        reviews,
        float(turnover),
        0.0,
        np.ones_like(index),
        units * prices[-1],
        cash,
        symbols.tolist(),
        source_end.date().isoformat(),
    )
