"""Markowitz minimum-variance frontier on aligned historical EUR returns."""

import calendar
import math
from bisect import bisect_right
from datetime import date, timedelta
from functools import lru_cache

import numpy as np
from fastapi import HTTPException
from scipy.optimize import linprog, minimize

from investor.assets.comparison import INDEX, ensure_references
from investor.db import connect
from investor.portfolio.service import PortfolioRequest, portfolio
from investor.portfolio.statistics import single_threaded_blas


def buckets(values, monthly):
    if not monthly:
        return values
    result = {}
    current_month = date.today().isoformat()[:7]
    for d, value in sorted(values.items()):
        if d[:7] < current_month:
            y, m = map(int, d[:7].split("-"))
            result[f"{d[:7]}-{calendar.monthrange(y, m)[1]:02d}"] = value
    return result


def observations(connection, asset):
    return {
        r["date"]: r["value"]
        for r in connection.execute(
            "SELECT date,value FROM observations WHERE asset_id=? ORDER BY date",
            (asset["id"],),
        )
        if math.isfinite(r["value"]) and r["value"] > 0
    }


def reference(connection, symbol):
    return {
        r["date"]: r["value"]
        for r in connection.execute(
            "SELECT date,value FROM reference_observations WHERE symbol=? AND value>0 ORDER BY date",
            (symbol,),
        )
        if math.isfinite(r["value"])
    }


def converted(values, fx, euro):
    """Use only FX known on the observation date, with a seven-day limit."""
    euro_dates = sorted(euro)
    fx_dates = euro_dates if fx is euro else sorted(fx) if fx is not None else []

    def rate(series, dates, day):
        if day in series:
            return series[day]
        i = bisect_right(dates, day) - 1
        if i < 0 or (date.fromisoformat(day) - date.fromisoformat(dates[i])).days > 7:
            return None
        return series[dates[i]]

    result = {}
    for d, value in values.items():
        eur = rate(euro, euro_dates, d)
        usd = eur if fx is euro else 1 if fx is None else rate(fx, fx_dates, d)
        if eur and usd:
            result[d] = value * usd / eur
    return result


def coordinates(weights, means, covariance):
    weights = np.atleast_2d(weights)
    returns = weights @ means
    risks = np.sqrt(
        np.maximum(np.einsum("ij,jk,ik->i", weights, covariance, weights), 0)
    )
    return [
        {
            "return": float(r * 100),
            "volatility": float(v * 100),
            "sharpe": float(r / v) if v > 1e-12 else None,
        }
        for r, v in zip(returns, risks, strict=True)
    ]


def markowitz_frontier(means, covariance):
    # Changing quantities leaves the unconstrained frontier unchanged. Key by
    # exact solver inputs, including the effect of any locked positions.
    if len(means) > 64:
        return _solve_frontier(means, covariance)
    upper, lower = _cached_frontier(
        np.asarray(means, dtype=float).tobytes(),
        np.asarray(covariance, dtype=float).tobytes(),
    )
    return [point.copy() for point in upper], [point.copy() for point in lower]


@lru_cache(maxsize=16)
def _cached_frontier(mean_bytes, covariance_bytes):
    means = np.frombuffer(mean_bytes, dtype=float)
    covariance = np.frombuffer(covariance_bytes, dtype=float).reshape(
        len(means), len(means)
    )
    return _solve_frontier(means, covariance)


def _solve_frontier(means, covariance):
    """Long-only QP: min wᵀΣw, 1ᵀw=1, μᵀw=target.

    Return the efficient upper branch and the inefficient lower branch separately.
    No inverse or random allocations: singular covariance matrices are supported.
    """
    count = len(means)
    if count < 2:
        return [], []
    covariance = np.asarray(covariance, dtype=float)
    scaled = covariance / max(float(np.max(np.diag(covariance))), 1e-12)
    budget = {
        "type": "eq",
        "fun": lambda w: w.sum() - 1,
        "jac": lambda w: np.ones(count),
    }

    def solve(initial, constraints):
        with single_threaded_blas():
            result = minimize(
                lambda w: float(w @ scaled @ w),
                initial,
                jac=lambda w: 2 * scaled @ w,
                bounds=[(0, 1)] * count,
                constraints=constraints,
                method="SLSQP",
                options={"ftol": 1e-12, "maxiter": 500},
            )
        if (
            not result.success
            or not np.all(np.isfinite(result.x))
            or abs(result.x.sum() - 1) > 1e-7
            or np.min(result.x) < -1e-7
            or any(abs(c["fun"](result.x)) > 1e-7 for c in constraints)
        ):
            raise HTTPException(
                503,
                "Le calcul de la frontière de Markowitz n’a pas convergé. Réessayez.",
            )
        return result.x

    minimum = solve(np.full(count, 1 / count), [budget])
    minimum_return = float(means @ minimum)
    spread = float(np.ptp(means))
    if spread < 1e-10:
        # Equal expected returns: the efficient set collapses to the minimum-risk point.
        return coordinates(minimum, means, covariance), []
    normalized_means = (means - means.min()) / spread

    # All minimum-variance portfolios share the same covariance exposure.
    # Among ties only the highest return is efficient.
    if np.linalg.matrix_rank(scaled) < count:
        equalities = np.vstack((np.ones(count), scaled))
        best = linprog(
            -normalized_means,
            A_eq=equalities,
            b_eq=equalities @ minimum,
            bounds=(0, 1),
        )
        if best.success and np.max(np.abs(scaled @ (best.x - minimum))) < 1e-10:
            minimum = best.x
            minimum_return = float(means @ minimum)

    def branch(endpoint):
        targets = np.linspace(minimum_return, float(endpoint), 81)
        allocations = [minimum]
        for target in targets[1:]:
            normalized_target = float((target - means.min()) / spread)
            extreme = int(
                np.argmax(means) if endpoint > minimum_return else np.argmin(means)
            )
            alpha = (target - minimum_return) / (means[extreme] - minimum_return)
            initial = (1 - alpha) * minimum + alpha * np.eye(count)[extreme]
            constraint = {
                "type": "eq",
                "fun": lambda w, t=normalized_target: float(normalized_means @ w - t),
                "jac": lambda w: normalized_means,
            }
            # For two assets the two equalities determine weights analytically.
            allocation = initial if count == 2 else solve(initial, [budget, constraint])
            allocations.append(allocation)
        return coordinates(allocations, means, covariance)

    upper = (
        branch(means.max())
        if means.max() - minimum_return > 1e-10
        else coordinates(minimum, means, covariance)
    )
    lower = branch(means.min()) if minimum_return - means.min() > 1e-10 else []
    return upper, lower


def risk_map(
    assets,
    histories,
    benchmark,
    years,
    *,
    portfolio_view=False,
    locked=None,
    portfolio_weights=None,
):
    monthly = any(a["frequency"] == "monthly" for a in assets)
    histories = [buckets(h, monthly) for h in histories] + [buckets(benchmark, monthly)]
    common = sorted(set.intersection(*(set(h) for h in histories)))
    if common:
        cutoff = (
            date.fromisoformat(common[-1]) - timedelta(days=int(years * 365.25))
        ).isoformat()
        common = [d for d in common if d >= cutoff]
    minimum = 12 if monthly else 21
    if len(common) - 1 < minimum:
        return {
            "status": "insufficient",
            "message": f"Il faut au moins {minimum} variations {'mensuelles' if monthly else 'quotidiennes'} communes avec l’ETF S&P 500 PEA PSP5 sur cette période.",
        }
    prices = np.array([[h[d] for d in common] for h in histories])
    returns = np.diff(prices, axis=1) / prices[:, :-1]
    periods = 12 if monthly else 252
    means = returns.mean(axis=1) * periods
    covariance = np.atleast_2d(np.cov(returns, ddof=1)) * periods
    count = len(histories)
    individual = coordinates(np.eye(count), means, covariance)
    points = [
        {"id": a["id"], "name": a["name"], "kind": "asset", **p}
        for a, p in zip(assets, individual[:-1], strict=True)
    ]
    points.append(
        {
            "id": "sp500",
            "name": "S&P 500 PEA · PSP5",
            "kind": "benchmark",
            **individual[-1],
        }
    )
    # The benchmark is a comparator, not a hidden addition to portfolio holdings.
    universe_means = means[:-1] if portfolio_view else means
    universe_covariance = covariance[:-1, :-1] if portfolio_view else covariance
    free = [i for i in range(len(universe_means)) if i not in (locked or {})]
    allocation_means, allocation_covariance = universe_means, universe_covariance
    if locked:
        fixed = np.array([locked.get(i, 0) for i in range(len(assets))])
        if not free:
            frontier, lower_frontier = (
                coordinates(fixed, universe_means, universe_covariance),
                [],
            )
        else:
            # Every free-allocation vertex includes exactly the same locked holdings.
            vertices = np.tile(fixed, (len(free), 1))
            vertices[np.arange(len(free)), free] = 1 - fixed.sum()
            allocation_means = vertices @ universe_means
            allocation_covariance = vertices @ universe_covariance @ vertices.T
            frontier, lower_frontier = (
                markowitz_frontier(allocation_means, allocation_covariance)
                if len(free) > 1
                else (coordinates([1], allocation_means, allocation_covariance), [])
            )
    else:
        frontier, lower_frontier = (
            markowitz_frontier(universe_means, universe_covariance)
            if assets
            else ([], [])
        )
    portfolio_details = {}
    if portfolio_view:
        cloud = []
        if len(free) > 1:
            generator = np.random.default_rng(0)
            # Sample both balanced and concentrated allocations to cover the
            # interior and the edges of the feasible region.
            if len(free) == 2:
                weights = np.arange(1, 121) / 121
                allocations = np.column_stack((weights, 1 - weights))
            else:
                allocations = np.vstack(
                    [
                        generator.dirichlet(
                            np.full(len(free), concentration), size=1000
                        )
                        for concentration in (0.3, 0.65, 1.25)
                    ]
                )
            cloud = coordinates(allocations, allocation_means, allocation_covariance)
        portfolio_point = None
        if portfolio_weights is not None and assets:
            portfolio_point = {
                "id": "current-portfolio",
                "name": "Portefeuille actuel",
                "kind": "portfolio",
                **coordinates(portfolio_weights, universe_means, universe_covariance)[
                    0
                ],
            }
        portfolio_details = {"portfolio_point": portfolio_point, "cloud": cloud}
    return {
        **portfolio_details,
        "status": "ready",
        "currency": "EUR",
        "frequency": "monthly" if monthly else "daily",
        "annualization": periods,
        "observations": len(common) - 1,
        "start": common[0],
        "end": common[-1],
        "points": points,
        "frontier": frontier,
        "lower_frontier": lower_frontier,
        "benchmark_asset_id": "yf-psp5.pa",
        "benchmark_name": "S&P 500 PEA · PSP5",
        "frontier_assets": [a["id"] for a in assets]
        + ([] if portfolio_view or not assets else ["sp500"]),
    }


def load_histories(connection, assets, *, include_benchmark=True, allow_cached=False):
    """Shared EUR total-return histories, with no interpolation or future FX.

    Stocks use observations (Yahoo Adj Close, distributions reinvested), never
    price_observations (raw share valuation). Do not add dividends again.
    """
    currencies = [
        a["unit"] if a["category"] in ("stock", "etf", "currency") else "USD"
        for a in assets
    ]
    currencies = ["GBP" if c == "GBp" else c for c in currencies]
    symbols = {"EURUSD=X"} | {f"{c}USD=X" for c in currencies if c != "USD"}
    if include_benchmark:
        symbols.add(INDEX)
    if ensure_references(connection, sorted(symbols), allow_cached=allow_cached):
        return None
    euro = reference(connection, "EURUSD=X")
    exchange = {"USD": None, "EUR": euro}
    for currency in set(currencies) - exchange.keys():
        exchange[currency] = reference(connection, f"{currency}USD=X")
    native = [observations(connection, asset) for asset in assets]
    histories = [
        converted(values, exchange[currency], euro)
        for values, currency in zip(native, currencies, strict=True)
    ]
    benchmark = (
        converted(reference(connection, INDEX), None, euro) if include_benchmark else {}
    )
    return histories, benchmark, native


def load_map(
    connection,
    assets,
    years,
    *,
    portfolio_view=False,
    locked=None,
    portfolio_weights=None,
):
    benchmark_asset = connection.execute(
        "SELECT * FROM assets WHERE id='yf-psp5.pa'"
    ).fetchone()
    if (
        benchmark_asset is None
        or not connection.execute(
            "SELECT 1 FROM observations WHERE asset_id='yf-psp5.pa' AND value>0 LIMIT 1"
        ).fetchone()
    ):
        job = connection.execute(
            "SELECT status FROM import_jobs WHERE symbol='PSP5.PA' ORDER BY id DESC LIMIT 1"
        ).fetchone()
        if job and job["status"] == "failed":
            raise HTTPException(
                503,
                "Historique de l’ETF S&P 500 PEA PSP5 indisponible. Relancez son import.",
            )
        connection.execute(
            "INSERT INTO import_jobs(symbol,category) SELECT 'PSP5.PA','etf' WHERE NOT EXISTS (SELECT 1 FROM import_jobs WHERE symbol='PSP5.PA' AND status IN ('queued','running'))"
        )
        return {"status": "pending"}
    selected = list(assets)
    index = next((i for i, a in enumerate(selected) if a["id"] == "yf-psp5.pa"), None)
    if index is None:
        selected.append(benchmark_asset)
    loaded = load_histories(
        connection, selected, include_benchmark=False, allow_cached=True
    )
    if loaded is None:
        return {"status": "pending"}
    all_histories, _, _ = loaded
    histories = all_histories[: len(assets)]
    benchmark = all_histories[index if index is not None else -1]
    return risk_map(
        assets,
        histories,
        benchmark,
        years,
        portfolio_view=portfolio_view,
        locked=locked,
        portfolio_weights=portfolio_weights,
    )


def asset_volatility(asset_id, years=3):
    with connect() as connection:
        asset = connection.execute(
            "SELECT * FROM assets WHERE id=?", (asset_id,)
        ).fetchone()
        if not asset:
            raise HTTPException(404, "Actif introuvable")
        if asset["metric"] == "yield":
            # Keep a real benchmark visible without misrepresenting a yield as a price return.
            result = load_map(connection, [], years)
            return {
                **result,
                "excluded": [
                    {
                        "id": asset["id"],
                        "name": asset["name"],
                        "reason": "Taux souverain : aucun prix obligataire pour calculer un rendement comparable au S&P 500.",
                    }
                ],
            }
        return load_map(connection, [asset], years)


def portfolio_volatility(request: PortfolioRequest):
    valuation = portfolio(request.model_copy(update={"include_correlation": False}))
    if valuation["status"] == "pending":
        return valuation
    positions = sorted(valuation["positions"], key=lambda p: p["id"])
    with connect() as connection:
        assets = [
            connection.execute("SELECT * FROM assets WHERE id=?", (p["id"],)).fetchone()
            for p in positions
        ]
        result = load_map(
            connection,
            assets,
            request.years,
            portfolio_view=True,
            portfolio_weights=[p["weight"] for p in positions],
            locked={
                i: p["weight"]
                for i, p in enumerate(positions)
                if p["id"] in request.locked_asset_ids
            },
        )
    return {
        **result,
        "positions": valuation["positions"],
        "excluded": valuation["excluded"],
    }
