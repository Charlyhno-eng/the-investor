"""Expose basket simulations through the shared single and batch interface."""

import asyncio
import json
import secrets
from typing import Literal

from fastapi import HTTPException
from pydantic import Field

from investor.portfolio import cac40, lari, sp500_rotation
from investor.portfolio.sp500_simulation import BatchSummary, Sp500SimulationRequest


class BasketSimulation(Sp500SimulationRequest):
    strategy: Literal["lari", "cac40", "sp500-rotation"]
    count: int = Field(default=1, ge=1, le=10000)
    fee_rate: float = Field(default=0.005, ge=0, le=0.1, allow_inf_nan=False)


def simulations(request):
    engine = {"lari": lari, "cac40": cac40, "sp500-rotation": sp500_rotation}[
        request.strategy
    ]
    source = engine.history()
    seed = request.seed if request.seed is not None else secrets.randbits(32)
    for i in range(request.count):
        payload = lari.LariRequest(
            period=str(request.years),
            capital=request.initial_capital,
            fee=request.fee_rate,
            whole_shares=request.whole_shares,
            seed=(seed + i) % 2**32,
        )
        yield seed, engine.run(source, payload)


def single(request):
    seed, r = next(simulations(request))
    return dict(
        status="ready",
        simulation=dict(seed=seed, source_end=r["source_end"]),
        comparison=dict(
            completed_quarters=r["completed_quarters"],
            benchmark_name="CAC 40" if request.strategy == "cac40" else "S&P 500 · EUR",
            metrics={k: r[k] for k in ("benchmark", "strategy")},
            equity=[
                dict(time=d, benchmark=b, strategy=s)
                for d, b, s in zip(r["days"], r["reference"], r["equity"], strict=True)
            ],
        ),
    )


async def stream(request, disconnected):
    summary = BatchSummary(include_context=True)
    results = simulations(request)
    try:
        for _ in range(request.count):
            if await disconnected():
                return
            seed, r = await asyncio.to_thread(next, results)
            summary.add({"metrics": r})
            yield (
                json.dumps(summary.snapshot(request.count, seed), allow_nan=False)
                + "\n"
            )
    except HTTPException as error:
        yield json.dumps(dict(status="error", message=error.detail)) + "\n"
