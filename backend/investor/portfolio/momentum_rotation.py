"""Quarterly cross-sectional ranking on adjusted EUR closes."""

from bisect import bisect_right
from datetime import date

import numpy as np

from investor.assets.momentum import months_before

LOOKBACK_MONTHS = 12
SKIP_MONTHS = 1
MAX_QUOTE_AGE_DAYS = 7


def _close(history, quotes, cutoff):
    index = bisect_right(quotes, cutoff.isoformat()) - 1
    if index >= 0:
        day = quotes[index]
        if (cutoff - date.fromisoformat(day)).days <= MAX_QUOTE_AGE_DAYS:
            return history[day]
    return None


def rank(histories, quotes, asset_ids, signal, tradable):
    start = months_before(signal, LOOKBACK_MONTHS)
    end = months_before(signal, SKIP_MONTHS)
    scores = [None] * len(asset_ids)
    for j in np.flatnonzero(tradable):
        first = _close(histories[j], quotes[j], start)
        last = _close(histories[j], quotes[j], end)
        if first is not None and last is not None:
            score = last / first - 1
            if np.isfinite(score):
                scores[j] = score
    ranked = sorted(
        (j for j, score in enumerate(scores) if score is not None),
        key=lambda j: (-scores[j], asset_ids[j]),
    )
    selected = ranked[: (len(ranked) + 2) // 3]
    target = np.zeros(len(asset_ids))
    if selected:
        target[selected] = 1 / len(selected)
    return target, np.array([score is not None for score in scores]), scores
