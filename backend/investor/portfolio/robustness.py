"""Diagnostics for aligned net equity paths. First column is the active strategy."""

from itertools import combinations

import numpy as np
from fastapi import HTTPException
from pydantic import BaseModel, Field
from scipy.stats import norm


class Audit(BaseModel):
    equity: list[list[float]] = Field(min_length=121, max_length=30000)
    effective: float | None = Field(default=None, ge=2, le=1e7)


def ratios(x):
    sd = x.std(axis=0, ddof=1)
    return np.divide(x.mean(axis=0), sd, out=np.full_like(sd, np.nan), where=sd > 1e-14)


def audit(payload):
    if any(
        len(row) != len(payload.equity[0]) or not 1 <= len(row) <= 200
        for row in payload.equity
    ):
        raise HTTPException(
            422, "Séries de même longueur requises, 200 colonnes maximum."
        )
    equity = np.array(payload.equity)
    if not np.isfinite(equity).all() or equity.min() <= 0:
        raise HTTPException(422, "Les capitaux doivent être positifs et finis.")
    x = equity[1:] / equity[:-1] - 1
    n, m = x.shape
    if m > 1 and len(np.unique(np.round(x.T, 12), axis=0)) != m:
        raise HTTPException(
            422,
            "Courbes de rendements identiques. Retirez les doublons avant la comparaison.",
        )
    sr = ratios(x)
    if not np.isfinite(sr).all():
        raise HTTPException(422, "Série constante ou invalide.")
    r = x[:, 0]
    z = (r - r.mean()) / r.std()
    se = np.sqrt(
        max(0, 1 - sr[0] * np.mean(z**3) + (np.mean(z**4) - 1) * sr[0] ** 2 / 4)
        / (n - 1)
    )
    if se < 1e-12:
        raise HTTPException(422, "Dispersion insuffisante.")
    rng = np.random.default_rng(42)
    boot = []
    for _ in range(1000):
        idx = (rng.integers(n, size=((n + 19) // 20, 1)) + np.arange(20)).ravel()[
            :n
        ] % n
        boot.append(ratios(r[idx, None])[0])
    valid = np.array(boot)[np.isfinite(boot)]
    interval = (
        (np.quantile(valid, [0.05, 0.95]) * np.sqrt(252)).tolist()
        if len(valid) >= 900
        else None
    )
    dsr = pbo = None
    folds = []
    if m > 1:
        trials = payload.effective
        if trials is not None:
            if trials > m:
                raise HTTPException(
                    422, "Le nombre effectif ne peut dépasser le nombre de variantes."
                )
            gamma = np.euler_gamma
            hurdle = sr.std(ddof=1) * (
                (1 - gamma) * norm.ppf(1 - 1 / trials)
                + gamma * norm.ppf(1 - 1 / (trials * np.e))
            )
            dsr = float(norm.cdf((sr[0] - hurdle) / se))
        blocks = np.array_split(np.arange(n), 8)
        losses = []
        for chosen in combinations(range(8), 4):
            train = np.concatenate([blocks[i] for i in chosen])
            test = np.concatenate([b for i, b in enumerate(blocks) if i not in chosen])
            a, b = ratios(x[train]), ratios(x[test])
            if np.isfinite(a).all() and np.isfinite(b).all():
                losses.append(np.mean(b[a == a.max()] <= np.median(b)))
        if len(losses) == 70:
            pbo = float(np.mean(losses))
        for i in range(4, 8):
            scores = ratios(x[: blocks[i][0]])
            if not np.isfinite(scores).all():
                continue
            winner = int(np.argmax(scores))
            folds.append(
                dict(
                    column=winner,
                    start=int(blocks[i][0]),
                    end=int(blocks[i][-1] + 1),
                    gain=float(np.prod(1 + x[blocks[i], winner]) - 1),
                )
            )
    return dict(
        psr=float(norm.cdf(sr[0] / se)),
        interval=interval,
        dsr=dsr,
        pbo=pbo,
        folds=folds,
    )
