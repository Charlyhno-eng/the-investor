"""Diversified annual S&P 500 selections using December IVV inventories."""

from pathlib import Path

import pandas as pd
from fastapi import HTTPException

from investor.portfolio import cac40, seasons

INDEX = "^GSPC"
ROOT = Path(__file__).parent


def history():
    frame = pd.read_csv(ROOT / "spprices.csv.gz", index_col=0, parse_dates=True)
    fx = frame.pop("EURUSD=X").ffill(limit=3)
    ranks = pd.read_csv(ROOT / "spranks.csv.gz", keep_default_na=False, na_values=[""])
    return frame.div(fx, axis=0), ranks


def select(rows, count, field):
    candidates = rows.dropna(subset=[field]).sort_values(
        field, ascending=False, kind="stable"
    )
    top = candidates.groupby("sector").head(count // 5).head(count)
    if len(top) != count:
        raise HTTPException(422, "Classement sectoriel incomplet.")
    return top.set_index("symbol")[field]


def run(source, request, *, count=20, momentum=True):
    frame, ranks = source
    end = frame.index[-1]
    years = int(request.period)
    field = "performance" if momentum else "weight"
    if request.seed is None:
        if years > 5:
            raise HTTPException(422, "Historique disponible sur cinq ans.")
        first = end.year - years
        picks = {
            y: select(ranks[ranks.year == y], count, field)
            for y in range(first, end.year)
        }
        # Only require observed prices during actual holding intervals, including sale.
        frame = frame.loc[
            str(first) :,
            [INDEX, *sorted(set().union(*(p.index for p in picks.values())))],
        ].copy()
        for year, pick in picks.items():
            held = frame.loc[str(year + 1), pick.index]
            sale = frame.loc[str(year + 2) :, pick.index].head(1)
            if not (held > 0).all().all() or not (sale > 0).all().all():
                raise HTTPException(422, "Cours manquants pendant la détention.")
        start = frame.index.searchsorted(pd.Timestamp(first + 1, 1, 1)) - 1
        # Pad inactive columns only. No shares are held at these dates.
        if not (frame[INDEX] > 0).all():
            raise HTTPException(422, "Indice incomplet.")
        frame = frame.where(frame > 0, 1.0)

        def rank(t):
            return picks[frame.index[t + 1].year - 1]
    else:
        latest = ranks[ranks.year == end.year - 1].set_index("symbol")
        pool = frame.columns[(frame > 0).all()].intersection(latest.index)
        frame = frame[[INDEX, *pool]]
        base = latest.loc[pool]
        # Retain two calendar years for the initial ranking before January.
        path = seasons.scenario(frame, request.seed, years)
        frame = pd.concat([frame.loc[str(end.year - 2) :], path.loc[path.index > end]])
        start = frame.index.get_loc(end)

        def rank(t):
            year = frame.index[t + 1].year - 1
            if year == end.year - 1:
                return select(base.reset_index(), count, field)
            close = frame.loc[str(year), pool].iloc[-1]
            prior = frame.loc[str(year - 1), pool].iloc[-1]
            scores = close / prior - 1
            if not momentum:
                scores = (
                    base.weight * close / frame.loc[str(end.year - 1), pool].iloc[-1]
                )
                scores /= scores.sum()
            return select(base.assign(**{field: scores}).reset_index(), count, field)

    result = cac40.annual(frame, request, INDEX, end, start, rank)
    result["names"] = {
        s: n.title()
        for s, n in zip(ranks.symbol, ranks.name, strict=True)
        if s in frame.columns
    }
    return result
