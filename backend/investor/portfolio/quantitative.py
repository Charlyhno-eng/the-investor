"""Read-only portfolio diagnostics and purchase planning."""

from datetime import date, timedelta
from functools import lru_cache
from typing import Literal

import numpy as np
from fastapi import HTTPException
from pydantic import Field
from scipy.optimize import Bounds, LinearConstraint, milp, minimize

from investor.db import connect
from investor.portfolio.service import PortfolioRequest, portfolio
from investor.portfolio.volatility import load_histories


class Plan(PortfolioRequest):
    amount: float = Field(default=1000, gt=0, le=1e9)
    fee: float = Field(default=0.005, ge=0, le=0.1)
    goal: Literal["robust", "variance", "equal", "risk", "diversify", "sharpe"] = (
        "robust"
    )


def target(cov, goal="variance", mean=None):
    n = len(cov)
    start = np.ones(n) / n
    if n == 1 or goal == "equal":
        return start
    scale = np.max(np.diag(cov))
    if scale == 0:
        return start
    c = cov / scale
    sigma = np.sqrt(np.diag(c))
    if goal == "sharpe" and max(mean) <= 0:
        raise HTTPException(422, "Aucun rendement moyen positif pour la cible Sharpe.")
    reward = mean / max(mean) if goal == "sharpe" else sigma

    def objective(w):
        v = c @ w
        risk = w @ v
        if goal == "variance":
            return risk, 2 * v
        if goal == "risk":
            return risk / 2 - np.log(w).mean(), v - 1 / (n * w)
        sd = np.sqrt(risk + 1e-12)
        return -(reward @ w) / sd, ((reward @ w) * v / sd**2 - reward) / sd

    parity = goal == "risk"
    result = minimize(
        objective,
        start,
        jac=True,
        method="SLSQP",
        bounds=[(1e-9, None) if parity else (0, 1)] * n,
        constraints=[]
        if parity
        else [
            {"type": "eq", "fun": lambda x: x.sum() - 1, "jac": lambda x: np.ones(n)}
        ],
        options={"ftol": 1e-9, "maxiter": 300},
    )
    if not result.success:
        raise HTTPException(
            422, "Optimisation instable sur cette période. Essayez une autre durée."
        )
    return result.x / result.x.sum()


def resample(x):
    rng = np.random.default_rng(42)
    n = len(x)
    for _ in range(1000):
        indices = (rng.integers(n, size=((n + 19) // 20, 1)) + np.arange(20)).ravel()[
            :n
        ] % n
        yield target(np.atleast_2d(np.cov(x[indices].T)))


@lru_cache(maxsize=4)
def bootstrap(raw, columns):
    """Reuse the fit when only the budget, goal, prices or holdings change."""
    x = np.frombuffer(raw, dtype=np.float64).reshape(-1, columns)
    samples = np.array(list(resample(x)))
    lo, hi = np.quantile(samples, [0.05, 0.95], axis=0)
    return samples.mean(axis=0), lo, hi


def purchases(values, prices, whole, eligible, weights, amount, fee):
    # Integer shares or continuous EUR. Minimize absolute EUR gaps plus unspent cash.
    units = np.where(whole, prices, 1.0)
    n = len(values)
    budget = amount / (1 + fee)
    gap = (values.sum() + budget) * weights - values
    eye = np.eye(n)
    matrix = np.block(
        [
            [np.diag(units), -eye],
            [-np.diag(units), -eye],
            [units[None, :], np.zeros((1, n))],
        ]
    )
    result = milp(
        np.r_[-1.01 * units, np.ones(n)],
        integrality=np.r_[whole, np.zeros(n)],
        bounds=Bounds(
            0, np.r_[np.where(eligible, budget / units, 0), np.full(n, np.inf)]
        ),
        constraints=LinearConstraint(matrix, -np.inf, np.r_[gap, -gap, budget]),
        options={"time_limit": 3, "mip_rel_gap": 0.0},
    )
    if not result.success:
        raise HTTPException(422, "Plan d’achat non résolu. Essayez un autre montant.")
    q = np.where(whole, np.rint(result.x[:n]), result.x[:n] / prices)
    if q @ prices > budget + 1e-7 or np.any(q < 0):
        raise HTTPException(422, "Budget non respecté.")
    return q


def analyze(req):
    valuation = portfolio(req.model_copy(update={"include_correlation": False}))
    if valuation["status"] == "pending":
        return valuation
    rows = valuation["positions"]
    if valuation["excluded"] or not rows:
        raise HTTPException(
            422, "Renseignez des positions valorisables en euros, sans ligne exclue."
        )
    with connect() as db:
        assets = [
            db.execute("SELECT * FROM assets WHERE id=?", (r["id"],)).fetchone()
            for r in rows
        ]
        if any(a["frequency"] != "daily" for a in assets):
            raise HTTPException(422, "Cours quotidiens requis pour chaque position.")
        loaded = load_histories(db, assets, include_benchmark=False, allow_cached=True)
    if loaded is None:
        return {"status": "pending"}
    histories = loaded[0]
    dates = sorted(set.intersection(*(set(h) for h in histories)))
    if dates:
        cutoff = (
            date.fromisoformat(dates[-1]) - timedelta(days=int(req.years * 365.25))
        ).isoformat()
        dates = [d for d in dates if d >= cutoff]
    if len(dates) < 61:
        raise HTTPException(422, "Il faut au moins 61 cours communs en euros.")
    prices = np.array([[h[d] for h in histories] for d in dates])
    x = prices[1:] / prices[:-1] - 1
    cov = np.atleast_2d(np.cov(x.T))
    if not np.isfinite(cov).all() or min(cov.diagonal()) <= 0:
        raise HTTPException(422, "Variance nulle ou rendements indisponibles.")
    values = np.array([r["value"] for r in rows])
    w = values / values.sum()
    variance = w @ cov @ w
    if variance <= 1e-18:
        raise HTTPException(422, "Risque global trop faible pour la décomposition.")
    contributions = w * (cov @ w) / variance
    eigen = np.maximum(np.linalg.eigvalsh(cov * np.outer(w, w))[::-1], 0)
    shares = eigen / eigen.sum()
    positive = shares[shares > 0]
    classic = target(cov)
    robust, lo, hi = bootstrap(x.tobytes(), x.shape[1])
    goal = robust if req.goal == "robust" else target(cov, req.goal, x.mean(axis=0))
    quotes = np.array([r["price"] for r in rows])
    whole = np.array([a["category"] in ("stock", "etf") for a in assets])
    allowed = np.array(
        [
            a["id"] not in req.locked_asset_ids
            and a["category"] in ("stock", "etf", "crypto")
            for a in assets
        ]
    )
    q = purchases(values, quotes, whole, allowed, goal, req.amount, req.fee)
    cost = q @ quotes
    after = (values + q * quotes) / (values.sum() + req.amount - cost * req.fee)
    annual = 365 if all(a["category"] == "crypto" for a in assets) else 252

    def metrics(weights):
        sd = np.sqrt(max(0, weights @ cov @ weights))
        return dict(
            volatility=float(sd * np.sqrt(annual)),
            sharpe=float(weights @ x.mean(axis=0) / sd * np.sqrt(annual))
            if sd > 1e-12
            else None,
        )

    for i, r in enumerate(rows):
        r.update(
            risk=float(contributions[i]),
            classic=float(classic[i]),
            robust=float(robust[i]),
            low=float(lo[i]),
            high=float(hi[i]),
            target=float(goal[i]),
            buy=float(q[i]),
            after=float(after[i]),
            allowed=bool(allowed[i]),
        )
    return dict(
        status="ready",
        start=dates[0],
        end=dates[-1],
        count=len(x),
        rows=rows,
        annual=annual,
        components=shares.tolist(),
        dimensions=float(np.exp(-positive @ np.log(positive))),
        before=metrics(w),
        after=metrics(after),
        fees=float(cost * req.fee),
        cash=float(max(0, req.amount - cost * (1 + req.fee))),
    )
