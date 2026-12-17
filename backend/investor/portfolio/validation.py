"""Chronological allocation validation; signals at t, execution at t+1 close."""

import math
from bisect import bisect_left, bisect_right
from datetime import date
from typing import Literal

import numpy as np
from fastapi import HTTPException
from pydantic import BaseModel, Field, model_validator

from investor.assets.momentum import months_before
from investor.db import connect
from investor.portfolio import etf_switch, momentum_rotation, psp5_agreement
from investor.portfolio.performance import optimize_weights
from investor.portfolio.research import residual_diagnostics, shrunk_covariance
from investor.portfolio.reversion import (
    daily_regression,
    regression_z,
    reversion_exits,
    reversion_orders,
)
from investor.portfolio.risk_parity import risk_contributions as measured_risk
from investor.portfolio.risk_parity import risk_parity_weights
from investor.portfolio.statistics import curve_metrics, factor_regression
from investor.portfolio.validation_history import align, history_notices, maturities
from investor.portfolio.volatility import load_histories


class ValidationRequest(BaseModel):
    asset_ids: list[str] = Field(min_length=1, max_length=20)
    mode: Literal[
        "volatility",
        "mean_reversion",
        "correlation",
        "risk_parity",
        "momentum_rotation",
        "etf_switch",
        "psp5_downside",
        "psp5_recovery",
    ] = "volatility"
    years: Literal[1, 3, 5, 10] = 5
    fee_rate: float = Field(default=0.005, ge=0, le=0.1, allow_inf_nan=False)
    initial_capital: float = Field(default=10000, ge=1, le=1e12, allow_inf_nan=False)
    benchmark_asset_id: str | None = None
    whole_shares: bool = False
    reversion_entry_z: float = Field(default=1.4, ge=0.5, le=4, allow_inf_nan=False)
    reversion_exit_z: float = Field(default=1.4, ge=0, le=4, allow_inf_nan=False)
    reversion_exit_mode: Literal["threshold", "trailing_z"] = "threshold"
    reversion_trailing_gap: float = Field(
        default=0.5, ge=0.1, le=2, allow_inf_nan=False
    )
    reversion_funding_min_z: float = Field(default=0, ge=0, le=2, allow_inf_nan=False)
    rebalance_tolerance: float = Field(default=0, ge=0, le=0.1, allow_inf_nan=False)
    risk_rebalance_tolerance: float = Field(
        default=0, ge=0, le=0.1, allow_inf_nan=False
    )
    execution_delay: int = Field(default=1, ge=1, le=2)
    spread_bps: float = Field(default=0, ge=0, le=100, allow_inf_nan=False)
    regularize_covariance: bool = False
    reversion_quality_filter: bool = False
    start_date: date | None = None
    end_date: date | None = None

    @model_validator(mode="after")
    def chronological_dates(self):
        if self.start_date and self.end_date and self.start_date >= self.end_date:
            raise ValueError("La date de début doit précéder la date de fin.")
        if self.mode in ("etf_switch", "psp5_downside", "psp5_recovery"):
            if "fee_rate" not in self.model_fields_set:
                self.fee_rate = 0.0012
            if self.asset_ids != ["yf-psp5.pa"]:
                raise ValueError("La stratégie S&P 500 exige uniquement PSP5.PA.")
            if self.benchmark_asset_id not in (None, "yf-psp5.pa"):
                raise ValueError("La référence de cette stratégie est PSP5.PA.")
            self.benchmark_asset_id = "yf-psp5.pa"
            if self.execution_delay != 1:
                raise ValueError("La bascule ETF s’exécute à la clôture suivante.")
        return self


def rebalance(values, cash, target, fee):
    """Self-financing trade, charging both purchases and sales, including entry."""
    wealth = float(values.sum() + cash)
    low, high = 0.0, wealth
    single = len(values) == 1
    if single:
        weight, old = float(target[0]), float(values[0])
    for _ in range(60):
        net = (low + high) / 2
        if net == low or net == high:
            break
        traded = (
            abs(net * weight - old) if single else np.abs(net * target - values).sum()
        )
        if net + fee * traded > wealth:
            high = net
        else:
            low = net
    net = (low + high) / 2
    volume = float(np.abs(net * target - values).sum())
    return net * target, net * (1 - target.sum()), fee * volume, volume / wealth


def invest_remainder(values, previous, wealth, target, units, mask, fee):
    """Use affordable whole securities with positive optimizer target weights."""
    while True:
        cost = float(np.abs(values - previous).sum()) * fee
        cash = wealth - float(values.sum()) - cost
        eligible = mask & (target > 1e-12) & (units * (1 + fee) <= cash + 1e-10)
        if not np.any(eligible):
            return values, max(0.0, cash), cost
        budgets = cash * target[eligible] / target[eligible].sum()
        additions = np.floor(budgets / (units[eligible] * (1 + fee)))
        if not np.any(additions):
            indices = np.flatnonzero(eligible)
            # Prefer the line furthest below its continuous target.
            j = indices[np.argmax((wealth * target - values)[indices])]
            values[j] += units[j]
        else:
            values[eligible] += additions * units[eligible]


def validation_data(
    assets,
    histories,
    benchmark,
    request,
    *,
    signal_histories=None,
    execution_histories=None,
    cash_distributions=None,
    benchmark_asset=None,
):
    """Pure engine: only training slices ever reach the allocation optimizer."""
    # Half-spread charged on each traded notional, separately disclosed.
    commission_rate = request.fee_rate
    request = request.model_copy(
        update={"fee_rate": request.fee_rate + request.spread_bps / 20000}
    )
    recovery = request.mode == "psp5_recovery"
    downside = recovery or request.mode == "psp5_downside"
    rotation = request.mode == "momentum_rotation"
    assets = [dict(a) for a in assets]
    if rotation and any(
        a.get("category") != "stock" or a.get("frequency") != "daily" for a in assets
    ):
        return {
            "status": "insufficient",
            "message": "La rotation momentum exige des actions à historique quotidien.",
        }
    if not benchmark:
        return {
            "status": "insufficient",
            "message": "Historique absent pour les actifs ou la référence.",
        }
    if any(
        not math.isfinite(value) or value <= 0
        for h in [*histories, benchmark]
        for value in h.values()
    ):
        return {
            "status": "insufficient",
            "message": "Les prix doivent être positifs et finis.",
        }
    if signal_histories is not None and any(
        not math.isfinite(value) or value <= 0
        for h in signal_histories
        for value in h.values()
    ):
        return {
            "status": "insufficient",
            "message": "Les cours de signal doivent être positifs et finis.",
        }
    nonempty = [h for h in histories if h] or [benchmark]
    end = min(max(benchmark), max(max(h) for h in nonempty))
    if request.end_date:
        end = min(end, request.end_date.isoformat())
    daily = [
        (min(h), h)
        for a, h in zip(assets, histories, strict=True)
        if h and a.get("frequency", "daily") == "daily"
    ]
    days = sorted(
        d
        for d in benchmark
        if d <= end and all(d < start or d in h for start, h in daily)
    )
    if len(days) < 2:
        return {"status": "insufficient", "message": "Pas assez de dates communes."}
    dates = [date.fromisoformat(d) for d in days]
    training_months = (
        etf_switch.REGRESSION_MONTHS if request.mode == "etf_switch" else 36
    )
    if rotation:
        training_months = momentum_rotation.LOOKBACK_MONTHS
    min_observations = (
        etf_switch.MIN_OBSERVATIONS if request.mode == "etf_switch" else 501
    )
    training_duration = (
        f"{training_months} mois"
        if rotation or request.mode == "etf_switch"
        else "trois ans"
    )
    earliest = months_before(dates[0], -training_months)
    requested = request.start_date or months_before(dates[-1], request.years * 12)
    first = bisect_left(dates, max(earliest, requested))
    if downside:
        first = max(psp5_agreement.WINDOW, bisect_left(dates, requested))
        training_duration = "32 variations quotidiennes"
    if first + 2 >= len(days):
        return {
            "status": "insufficient",
            "message": f"Il faut {training_duration} d’apprentissage puis une période de validation pour au moins un actif.",
        }
    used_start = months_before(dates[first], training_months).isoformat()
    if downside:
        used_start = days[first - psp5_agreement.WINDOW]
    for a, h in zip(
        [*assets, {"frequency": "daily"}], [*histories, benchmark], strict=True
    ):
        quotes = sorted(d for d in h if used_start <= d <= days[-1])
        if a.get("frequency", "daily") == "daily" and any(
            (date.fromisoformat(b) - date.fromisoformat(a)).days > 10
            for a, b in zip(quotes, quotes[1:], strict=False)
        ):
            return {
                "status": "insufficient",
                "message": "Un trou de plus de dix jours existe dans les historiques. Vérifiez les données.",
            }
    aligned = np.column_stack([align(h, days) for h in [*histories, benchmark]])
    # Unit placeholders are never tradable or used to train a new listing.
    prices = np.where(np.isfinite(aligned), aligned, 1.0)
    if not np.all(np.isfinite(prices)) or np.any(prices <= 0):
        return {
            "status": "insufficient",
            "message": "Les prix doivent être positifs et finis.",
        }
    signal_prices = np.column_stack(
        [
            align(h, days)
            for h in (signal_histories if signal_histories is not None else histories)
        ]
    )
    if np.any(np.isfinite(signal_prices) & (signal_prices <= 0)):
        return {
            "status": "insufficient",
            "message": "Les cours de signal doivent être positifs et finis.",
        }
    tradable = np.column_stack(
        [
            [day in history for day in days]
            if asset.get("frequency", "daily") == "daily"
            else np.isfinite(aligned[:, j])
            for j, (asset, history) in enumerate(zip(assets, histories, strict=True))
        ]
    )
    passive = np.array(
        [
            request.mode == "mean_reversion"
            and a.get("category", "stock") not in ("stock", "crypto")
            for a in assets
        ]
    )
    if rotation:
        rotation_quotes = [sorted(h) for h in histories]
        rotation_ids = [a["id"] for a in assets]
    scale = request.initial_capital / 100
    instruments = [
        *[dict(a) for a in assets],
        dict(benchmark_asset) if benchmark_asset is not None else {"category": "index"},
    ]
    whole = np.array(
        [
            request.whole_shares and a.get("category") in ("stock", "etf")
            for a in instruments
        ]
    )
    execution_prices = prices.copy()
    distributions = np.zeros_like(prices)
    for j in np.flatnonzero(whole):
        history = execution_histories[j] if execution_histories else {}
        raw_prices = align(history, days)
        needed = np.isfinite(aligned[:, j])
        observed = [*histories, benchmark][j]
        if any(d not in history for d in observed if days[first] <= d <= days[-1]):
            raw_prices[:] = np.nan
        if np.any(
            needed[first:]
            & (~np.isfinite(raw_prices[first:]) | (raw_prices[first:] <= 0))
        ):
            return {
                "status": "insufficient",
                "message": f"Cours non ajustés des dividendes manquants pour {instruments[j]['name']} : le mode titres entiers nécessite ces cours.",
            }
        for i in range(first, len(days)):
            if needed[i]:
                execution_prices[i, j] = raw_prices[i]
        payouts = sorted((cash_distributions or [{} for _ in instruments])[j].items())
        k = 0
        for i in range(first + 1, len(days)):
            while k < len(payouts) and payouts[k][0] <= days[i]:
                day, amount = payouts[k]
                if day > days[i - 1]:
                    distributions[i, j] += amount
                k += 1
    # Anchor all quarter anniversaries to the initial signal, avoiding calendar drift.
    signals = []
    quarter = 0
    while True:
        i = bisect_left(dates, months_before(dates[first], -3 * quarter))
        if i + 1 >= len(days):
            break
        signals.append(i)
        quarter += 1
    events = {
        i + request.execution_delay: i
        for i in signals
        if i + request.execution_delay < len(days)
    }
    if downside:
        matured = np.arange(len(days))[:, None] >= psp5_agreement.WINDOW
    elif not rotation:
        # Only the daily strategies consult eligibility between quarter ends.
        checks = (
            range(first, len(days))
            if request.mode in ("mean_reversion", "etf_switch")
            else list(events.values())
        )
        matured = np.zeros_like(tradable)
        matured[checks] = maturities(
            histories,
            [days[i] for i in checks],
            months=training_months,
            min_observations=min_observations,
        )
    keys = ("strategy", "equal", "eligible_equal", "buy_hold", "benchmark")
    count = len(assets)
    books = {key: (np.zeros(1 if key == "benchmark" else count), 100.0) for key in keys}
    costs = dict.fromkeys(keys, 0.0)
    turnovers = dict.fromkeys(keys, 0.0)
    initial_turnover = dict.fromkeys(keys, 0.0)
    exposed_capital_days = dict.fromkeys(keys, 0.0)
    equity, folds, active = [], [], None
    snapshots = {}
    signal_dates = set(events.values())
    # execution_prices already contains adjusted prices for fractional assets.
    growths = execution_prices[first + 1 :] / execution_prices[first:-1]
    payout_dates = np.any(distributions != 0, axis=1)
    transactions = []
    position_traces = []
    cost_basis = np.zeros(count)
    received_dividends = np.zeros(count)
    strategy_entered = False
    if request.mode == "mean_reversion":
        daily_scores = daily_regression(signal_prices, dates)
    reversion_peaks = np.full(count, np.nan)
    passive_entered = np.zeros(count, dtype=bool)
    buy_hold_entered = np.zeros(count, dtype=bool)
    # Independent initial budgets drift without transfers or weight resets.
    agreement = (
        psp5_agreement.recovery_targets(signal_prices[:, 0])
        if recovery
        else psp5_agreement.targets(days, signal_prices[:, 0])
        if downside
        else None
    )
    sleeve_names = ("downside",) if downside else etf_switch.SLEEVE_NAMES
    etf_values = np.zeros(len(sleeve_names))
    etf_cash = 100 * np.array([1.0] if downside else etf_switch.INITIAL_SHARES)
    etf_risk_on = [False] * len(sleeve_names)
    if request.mode == "etf_switch":
        etf_risk_on[0] = etf_switch.initial_slow_state(
            dates,
            first,
            lambda signal: regression_z(
                signal_prices[:, :1],
                dates,
                signal,
                months=etf_switch.SLOW_REGRESSION_MONTHS,
                min_observations=etf_switch.SLOW_MIN_OBSERVATIONS,
            )[0],
        )
    etf_last_target = [None] * len(sleeve_names)

    def record_trades(
        before, after, execution, signal, scores=None, reasons=None, sleeve=None
    ):
        delta = after - before
        trade_cash = float(books["strategy"][1] * scale)
        portfolio_before = float(before.sum() * scale + trade_cash)
        if scores is None and np.any(np.abs(delta) > 1e-9):
            scores = regression_z(signal_prices, dates, signal)
        diagnostics = (
            residual_diagnostics(signal_prices, dates, signal)
            if request.mode == "mean_reversion" and np.any(np.abs(delta) > 1e-9)
            else None
        )
        # Sales precede purchases, matching the self-financing rebalance.
        for j in np.argsort(delta):
            amount = float(abs(delta[j]))
            if amount <= 1e-9:
                continue
            quantity = amount * scale / execution_prices[execution, j]
            cash_before = trade_cash
            trade_cash -= float(delta[j] * scale + amount * request.fee_rate * scale)
            profit_return = None
            if delta[j] > 0:
                cost_basis[j] += amount * scale * (1 + request.fee_rate)
            else:
                fraction = min(1.0, amount / before[j])
                basis = cost_basis[j] * fraction
                dividend = received_dividends[j] * fraction
                if basis > 0:
                    profit_return = (
                        amount * scale * (1 - request.fee_rate) + dividend
                    ) / basis - 1
                cost_basis[j] -= basis
                received_dividends[j] -= dividend
            transactions.append(
                {
                    "reason": reasons[j] if reasons is not None else "rebalance",
                    "sleeve": sleeve,
                    "profit_return": profit_return,
                    "residual_diagnostics": (
                        {
                            k: (
                                bool(v[j])
                                if k == "allowed"
                                else float(v[j])
                                if np.isfinite(v[j])
                                else None
                            )
                            for k, v in diagnostics.items()
                        }
                        if diagnostics is not None
                        else None
                    ),
                    "asset_id": assets[j]["id"],
                    "name": assets[j]["name"],
                    "signal": days[signal],
                    "execution": days[execution],
                    "side": "buy" if delta[j] > 0 else "sell",
                    "quantity": int(
                        round(amount * scale / execution_prices[execution, j])
                    )
                    if whole[j]
                    else quantity,
                    "price": float(execution_prices[execution, j]),
                    "amount": amount * scale,
                    "fee": amount * request.fee_rate * scale,
                    "commission": amount * commission_rate * scale,
                    "spread_cost": amount
                    * (request.fee_rate - commission_rate)
                    * scale,
                    "cash_before": cash_before,
                    "cash_after": trade_cash,
                    "portfolio_before": portfolio_before,
                    "z": scores[j] if scores is not None else None,
                }
            )

    def wealths():
        return {key: float(v.sum() + cash) for key, (v, cash) in books.items()}

    risk_covariance = None

    def actual_risk():
        if risk_covariance is None:
            return None
        result = measured_risk(books["strategy"][0], risk_covariance)
        return result.tolist() if result is not None else None

    def finish(end, complete):
        if active is None:
            return
        if risk_covariance is not None:
            active["risk_contributions_end"] = actual_risk()
        active["end"] = end
        active["complete"] = complete
        closing = wealths()
        active["returns"] = {
            key: closing[key] / active["capital_before"][key] - 1 for key in keys
        }
        folds.append(active.copy())

    for i in range(first, len(days)):
        if i > first:
            interval_days = (dates[i] - dates[i - 1]).days
            # Exclude the shared wait from the signal to the first execution.
            if i > first + 1:
                for key, (values, cash) in books.items():
                    invested = values.sum()
                    total = float(invested + cash)
                    exposure = float(invested / total)
                    exposed_capital_days[key] += interval_days * min(
                        max(exposure, 0.0), 1.0
                    )
            growth = growths[i - first - 1]
            for key, (values, cash) in books.items():
                columns = slice(-1, None) if key == "benchmark" else slice(None, -1)
                if payout_dates[i]:
                    previous_units = values * scale / execution_prices[i - 1, columns]
                    payout = previous_units * distributions[i, columns] / scale
                    cash += float(payout.sum())
                    if key == "strategy":
                        received_dividends += payout * scale
                books[key] = values * growth[columns], cash
        if i in events:
            signal_values, signal_cash = snapshots.pop(events[i])
            signal_total = float(signal_values.sum() + signal_cash)
            current = (
                signal_values / signal_total
                if signal_values.sum() > 0
                else np.full(count, 1 / count)
            )
            finish(days[i], True)  # End the preceding holding period BEFORE trading.
            signal = events[i]
            lower = bisect_left(dates, months_before(dates[signal], training_months))
            train_end = signal
            if downside:
                lower = signal - psp5_agreement.WINDOW
            elif rotation:
                train_end = (
                    bisect_right(
                        dates,
                        months_before(dates[signal], momentum_rotation.SKIP_MONTHS),
                    )
                    - 1
                )
            elif (
                signal - lower < min_observations - 1
                or (dates[lower] - months_before(dates[signal], training_months)).days
                > 7
            ):
                return {
                    "status": "insufficient",
                    "message": f"{training_months} mois et au moins {min_observations - 1} variations communes sont nécessaires au {days[signal]}.",
                }
            training = prices[lower + 1 : train_end + 1] / prices[lower:train_end] - 1
            tradable_pair = tradable[signal] & tradable[i]
            eligible = tradable_pair if rotation else matured[signal] & tradable_pair
            if request.mode == "etf_switch":
                eligible = tradable[signal] & tradable[i] & matured[signal, 0]
            try:
                target = np.zeros(count)
                if rotation:
                    target, eligible, momentum_scores = momentum_rotation.rank(
                        histories,
                        rotation_quotes,
                        rotation_ids,
                        dates[signal],
                        tradable[signal],
                    )
                elif request.mode in (
                    "mean_reversion",
                    "etf_switch",
                    "psp5_downside",
                    "psp5_recovery",
                ):
                    target = signal_values / signal_total
                elif np.any(eligible):
                    subset = current[eligible]
                    subset = (
                        subset / subset.sum()
                        if subset.sum() > 0
                        else np.full(eligible.sum(), 1 / eligible.sum())
                    )
                    target[eligible] = (
                        risk_parity_weights(training[:, :-1][:, eligible])
                        if request.mode == "risk_parity"
                        else optimize_weights(
                            training[:, :-1][:, eligible],
                            subset,
                            request.mode,
                            continuous_correlation=request.mode == "correlation",
                            elapsed_years=(dates[signal] - dates[lower]).days / 365.25,
                            covariance_override=(
                                shrunk_covariance(training[:, :-1][:, eligible])
                                if request.regularize_covariance
                                and request.mode == "volatility"
                                else None
                            ),
                        )
                    )
            except HTTPException as error:
                return {
                    "status": "insufficient",
                    "message": f"Validation interrompue au {days[signal]} : {error.detail} Aucun trimestre n’est ignoré.",
                }
            risk_contributions = None
            if request.mode == "risk_parity" and np.any(eligible):
                covariance = np.atleast_2d(
                    np.cov(training[:, :-1][:, eligible], rowvar=False, ddof=1)
                )
                weights = target[eligible]
                contributions = weights * (covariance @ weights)
                full = np.zeros(count)
                full[eligible] = contributions / contributions.sum()
                risk_contributions = full.tolist()
                risk_covariance = np.zeros((count, count))
                risk_covariance[np.ix_(eligible, eligible)] = covariance
            active = {
                "risk_contributions": risk_contributions,
                "signal": days[signal],
                "execution": days[i],
                "train_start": days[lower],
                "train_end": days[train_end],
                "observations": len(training),
                "weights": (
                    signal_values / signal_total
                    if request.mode == "mean_reversion"
                    else target
                ).tolist(),
                "training_beta": factor_regression(
                    training[:, :-1] @ target, training[:, -1], 252
                )[1],
                "capital_before": wealths(),
                "costs": {},
                "turnover": {},
            }
            if rotation:
                active["momentum_scores"] = momentum_scores
            for key in keys:
                if key == "strategy" and request.mode in (
                    "mean_reversion",
                    "etf_switch",
                    "psp5_downside",
                    "psp5_recovery",
                ):
                    active["costs"][key] = active["turnover"][key] = 0.0
                    continue
                if key == "buy_hold" or (key == "benchmark" and len(folds) > 0):
                    active["costs"][key] = active["turnover"][key] = 0.0
                    continue
                weights = (
                    target
                    if key == "strategy"
                    else np.ones(1)
                    if key == "benchmark"
                    else eligible.astype(float) / max(1, int(eligible.sum()))
                    if key == "eligible_equal" or (rotation and key == "equal")
                    else (tradable[signal] & tradable[i]).astype(float) / count
                )
                if key == "strategy" and (
                    request.rebalance_tolerance > 0
                    or (
                        request.mode == "risk_parity"
                        and request.risk_rebalance_tolerance > 0
                    )
                ):
                    drift = np.max(np.abs(target - signal_values / signal_total))
                    cash_drift = abs(1 - target.sum() - signal_cash / signal_total)
                    weight_ok = (
                        request.rebalance_tolerance == 0
                        or max(drift, cash_drift) <= request.rebalance_tolerance
                    )
                    risk_ok = True
                    if (
                        request.mode == "risk_parity"
                        and request.risk_rebalance_tolerance > 0
                    ):
                        actual = (
                            measured_risk(signal_values, risk_covariance)
                            if risk_covariance is not None
                            else None
                        )
                        risk_ok = (
                            actual is not None
                            and risk_contributions is not None
                            and np.max(np.abs(actual - np.array(risk_contributions)))
                            <= request.risk_rebalance_tolerance
                            and cash_drift <= 0.03
                        )
                    if signal_values.sum() > 0 and weight_ok and risk_ok:
                        active["costs"][key] = active["turnover"][key] = 0.0
                        active["rebalance_skipped"] = True
                        active["risk_contributions_execution"] = actual_risk()
                        continue
                values, remaining, cost, turnover = rebalance(
                    *books[key], weights, request.fee_rate
                )
                columns = slice(-1, None) if key == "benchmark" else slice(None, -1)
                mask = whole[columns]
                if np.any(mask):
                    units = execution_prices[i, columns] / scale
                    values[mask] = (
                        np.floor(values[mask] / units[mask] + 1e-10) * units[mask]
                    )
                    previous, cash = books[key]
                    volume = float(np.abs(values - previous).sum())
                    cost = volume * request.fee_rate
                    remaining = float(previous.sum() + cash - values.sum() - cost)
                    if key == "strategy" or (
                        rotation and key in ("equal", "eligible_equal")
                    ):
                        values, remaining, cost = invest_remainder(
                            values,
                            previous,
                            float(previous.sum() + cash),
                            weights,
                            units,
                            mask,
                            request.fee_rate,
                        )
                        volume = float(np.abs(values - previous).sum())
                    turnover = volume / float(previous.sum() + cash)
                if key == "strategy":
                    record_trades(books[key][0], values, i, signal)
                books[key] = values, remaining
                if key == "strategy" and risk_covariance is not None:
                    active["risk_contributions_execution"] = actual_risk()
                costs[key] += cost
                if not folds or (
                    rotation
                    and key in ("strategy", "equal", "eligible_equal")
                    and initial_turnover[key] == 0
                ):
                    initial_turnover[key] += turnover
                else:
                    turnovers[key] += turnover
                active["costs"][key], active["turnover"][key] = cost, turnover
        if i > first and not buy_hold_entered.all():
            # Each buy-and-hold sleeve retains its initial budget until listing.
            before, cash = books["buy_hold"]
            values = before.copy()
            for j in np.flatnonzero(~buy_hold_entered & tradable[i - 1] & tradable[i]):
                amount = min(100 / count, cash) / (1 + request.fee_rate)
                if whole[j]:
                    unit = execution_prices[i, j] / scale
                    amount = np.floor(amount / unit + 1e-10) * unit
                values[j] += amount
                cash -= amount * (1 + request.fee_rate)
                buy_hold_entered[j] = True
                costs["buy_hold"] += amount * request.fee_rate
                initial_turnover["buy_hold"] += amount / 100
                if active is not None:
                    active["costs"]["buy_hold"] += amount * request.fee_rate
                    active["turnover"]["buy_hold"] += amount / 100
            books["buy_hold"] = values, cash
        if request.mode == "mean_reversion" and i >= first + request.execution_delay:
            scores = daily_scores(i - request.execution_delay)
            before, cash = books["strategy"]
            values = before.copy()
            for j in np.flatnonzero(
                passive & ~passive_entered & tradable[i - 1] & tradable[i]
            ):
                amount = (100 / count) / (1 + request.fee_rate)
                if whole[j]:
                    unit = execution_prices[i, j] / scale
                    amount = np.floor(amount / unit + 1e-10) * unit
                values[j] += amount
                cash -= amount * (1 + request.fee_rate)
                passive_entered[j] = True
            reserved = float(np.sum(passive & ~passive_entered)) * 100 / count
            order_scores = [
                score
                if not passive[j]
                and tradable[i - 1, j]
                and tradable[i, j]
                and matured[i - request.execution_delay, j]
                else None
                for j, score in enumerate(scores)
            ]
            exits = reversion_exits(
                before,
                order_scores,
                reversion_peaks,
                exit_z=request.reversion_exit_z,
                mode=request.reversion_exit_mode,
                gap=request.reversion_trailing_gap,
            )
            values, remaining_cash = reversion_orders(
                values,
                max(0.0, cash - reserved),
                order_scores,
                request.fee_rate,
                unit_prices=execution_prices[i, :-1] / scale,
                whole=whole[:-1],
                active=(~passive & tradable[i - 1] & tradable[i]),
                portfolio_value=float(values.sum() + cash),
                entry_z=request.reversion_entry_z,
                exit_z=request.reversion_exit_z,
                funding_min_z=request.reversion_funding_min_z,
                exits=exits,
                entry_allowed=(
                    residual_diagnostics(
                        signal_prices, dates, i - request.execution_delay
                    )["allowed"]
                    if request.reversion_quality_filter
                    else None
                ),
            )
            for j in range(count):
                if values[j] <= 1e-12:
                    reversion_peaks[j] = np.nan
                elif before[j] <= 1e-12 and order_scores[j] is not None:
                    reversion_peaks[j] = order_scores[j]
            volume = float(np.abs(values - before).sum())
            capital_before = float(before.sum() + books["strategy"][1])
            cost = volume * request.fee_rate
            turn = volume / capital_before
            reasons = [
                "buy_hold"
                if passive[j]
                else "entry"
                if values[j] > before[j]
                else "trailing_z"
                if exits[j] and request.reversion_exit_mode == "trailing_z"
                else "threshold"
                if exits[j]
                else "funding"
                for j in range(count)
            ]
            record_trades(
                before, values, i, i - request.execution_delay, scores, reasons
            )
            books["strategy"] = values, remaining_cash + reserved
            costs["strategy"] += cost
            if volume > 1e-9 and not strategy_entered:
                initial_turnover["strategy"] += turn
                strategy_entered = True
            else:
                turnovers["strategy"] += turn
            if active is not None:
                active["costs"]["strategy"] += cost
                active["turnover"]["strategy"] += turn
        if (downside or request.mode == "etf_switch") and i > first:
            if downside:
                prior_weight = etf_values[0] / (etf_values[0] + etf_cash[0])
            # Mirror the consolidated book's prices and cash distributions.
            etf_cash += etf_values * distributions[i, 0] / execution_prices[i - 1, 0]
            etf_values *= growth[0]
            signal = i - 1
            scheduled = (
                days[signal][:7] != days[signal - 1][:7],
                (signal - first) % etf_switch.DECISION_SESSIONS == 0,
            )
            if downside:
                scheduled = (True,)
            plans = []
            if np.all(tradable[signal] & tradable[i]):
                for sleeve in range(len(sleeve_names)):
                    if not matured[signal, 0]:
                        continue
                    if not scheduled[sleeve] and etf_last_target[sleeve] is not None:
                        continue
                    score = None
                    desired = etf_risk_on[sleeve]
                    if downside:
                        weight = agreement[signal]
                        if (
                            etf_last_target[sleeve] is not None
                            and abs(weight - prior_weight) < psp5_agreement.BAND
                        ):
                            continue
                    elif scheduled[sleeve]:
                        kwargs = {
                            "months": etf_switch.SLOW_REGRESSION_MONTHS
                            if sleeve == 0
                            else etf_switch.REGRESSION_MONTHS,
                            "min_observations": etf_switch.SLOW_MIN_OBSERVATIONS
                            if sleeve == 0
                            else etf_switch.MIN_OBSERVATIONS,
                        }
                        score = regression_z(
                            signal_prices[:, :1], dates, signal, **kwargs
                        )[0]
                        previous_score = regression_z(
                            signal_prices[:, :1], dates, signal - 1, **kwargs
                        )[0]
                        if sleeve == 0:
                            desired = etf_switch.slow_target(
                                score, previous_score, desired
                            )
                        else:
                            desired = etf_switch.defensive_target(
                                score, previous_score, desired
                            )
                    if not downside:
                        weight = 1.0 if desired else etf_switch.DEFENSIVE_WEIGHT
                        etf_risk_on[sleeve] = desired
                        if etf_last_target[sleeve] == weight:
                            continue
                    old = float(etf_values[sleeve])
                    capital = float(old + etf_cash[sleeve])
                    values, _, _, _ = rebalance(
                        np.array([old]),
                        float(etf_cash[sleeve]),
                        np.array([weight]),
                        request.fee_rate,
                    )
                    if whole[0]:
                        unit = execution_prices[i, 0] / scale
                        values[0] = np.floor(values[0] / unit + 1e-10) * unit
                    delta = float(values[0] - old)
                    cost = abs(delta) * request.fee_rate
                    remaining = max(0.0, capital - values[0] - cost)
                    plans.append((delta, sleeve, values[0], remaining, cost, score))
                    etf_last_target[sleeve] = weight
                # Record real sleeve orders, including offsetting trades and fees.
                # Sales precede buys in the consolidated cash/cost-basis ledger.
                initial_allocation = not strategy_entered
                allocation_capital = float(
                    books["strategy"][0].sum() + books["strategy"][1]
                )
                for delta, sleeve, value, remaining, cost, score in sorted(plans):
                    before, cash = books["strategy"]
                    after = before + delta
                    name = sleeve_names[sleeve]
                    reason = (
                        (
                            "etf_slow_entry_sp500"
                            if etf_risk_on[sleeve]
                            else "etf_slow_defensive_sp500"
                        )
                        if sleeve == 0
                        else (
                            "etf_rebound_sp500"
                            if etf_risk_on[sleeve]
                            else "etf_defensive_sp500"
                        )
                    )
                    if downside:
                        reason = (
                            "recovery_rebalance" if recovery else "agreement_rebalance"
                        )
                    record_trades(
                        before, after, i, signal, [score], [reason], sleeve=name
                    )
                    etf_values[sleeve], etf_cash[sleeve] = value, remaining
                    books["strategy"] = after, cash - delta - cost
                    costs["strategy"] += cost
                    turn = abs(delta) / allocation_capital
                    if abs(delta) > 1e-9 and initial_allocation:
                        initial_turnover["strategy"] += turn
                        strategy_entered = True
                    else:
                        turnovers["strategy"] += turn
                    if active is not None:
                        active["costs"]["strategy"] += cost
                        active["turnover"]["strategy"] += turn
        if i in signal_dates:
            snapshots[i] = (books["strategy"][0].copy(), books["strategy"][1])
        equity.append({"time": days[i], **wealths()})
    finish(days[-1], False)
    if rotation and not any(
        score is not None for fold in folds for score in fold["momentum_scores"]
    ):
        return {
            "status": "insufficient",
            "message": "Aucune action ne dispose des cours nécessaires au classement momentum sur cette période.",
        }
    elapsed = (dates[-1] - dates[first]).days / 365.25
    curves = {key: np.array([p[key] for p in equity]) for key in keys}
    if any(not np.all(np.isfinite(c)) or np.any(c <= 0) for c in curves.values()):
        return {
            "status": "insufficient",
            "message": "Les valeurs simulées dépassent les limites du calcul.",
        }
    changes = {key: c[1:] / c[:-1] - 1 for key, c in curves.items()}
    completed = [f for f in folds if f["complete"]]
    metrics = {}
    for key in keys:
        metrics[key] = {
            **curve_metrics(
                curves[key],
                changes[key],
                changes["benchmark"],
                elapsed,
                252,
                benchmark=key == "benchmark",
            ),
            "cost_base_100": costs[key],
            "cost_eur": costs[key] * scale,
            "commission_eur": costs[key] * scale * commission_rate / request.fee_rate
            if request.fee_rate
            else 0,
            "spread_cost_eur": costs[key]
            * scale
            * (request.fee_rate - commission_rate)
            / request.fee_rate
            if request.fee_rate
            else 0,
            "market_exposure": exposed_capital_days[key]
            / (dates[-1] - dates[first + 1]).days,
            "annual_turnover": turnovers[key] / elapsed,
            "initial_turnover": initial_turnover[key],
            "positive_quarters": sum(f["returns"][key] > 0 for f in completed),
            "winning_quarters": sum(
                f["returns"][key] > f["returns"]["benchmark"] for f in completed
            ),
            "worst_quarter": min((f["returns"][key] for f in completed), default=None),
        }
    diagnostics = []
    if request.mode == "mean_reversion":
        diagnostic = residual_diagnostics(signal_prices, dates, len(days) - 1)
        scores = regression_z(signal_prices, dates, len(days) - 1)
        for j, asset in enumerate(assets):
            diagnostics.append(
                {
                    "id": asset["id"],
                    "name": asset["name"],
                    "z": scores[j],
                    **{
                        k: float(v[j]) if np.isfinite(v[j]) else None
                        for k, v in diagnostic.items()
                        if k != "allowed"
                    },
                }
            )
    return {
        "status": "ready",
        "diagnostics": diagnostics,
        "position_traces": position_traces,
        "start": days[first],
        "end": days[-1],
        "requested_start": requested.isoformat(),
        "training_years": None if downside else training_months / 12,
        "holding_months": None
        if request.mode
        in ("mean_reversion", "etf_switch", "psp5_downside", "psp5_recovery")
        else 3,
        "reporting_months": 3,
        "fee_rate": commission_rate,
        "spread_bps": request.spread_bps,
        "parameters": {**request.model_dump(mode="json"), "fee_rate": commission_rate},
        "protocol": {
            "execution": f"common_close_t_plus_{request.execution_delay}",
            "spread_bps": request.spread_bps,
            "annualization": 252,
            "survivorship_and_selection_bias": True,
            "cash_return": 0,
            "exposure_basis": "invested_capital_calendar_time_after_first_execution",
            "whole_shares": request.whole_shares,
            "dividends_paid_as_cash": bool(np.any(whole)),
            "etf_switch": etf_switch.protocol()
            if request.mode == "etf_switch"
            else None,
            "signal_frequency": (
                "daily"
                if downside
                else "monthly_and_every_5_sessions"
                if request.mode == "etf_switch"
                else "daily"
                if request.mode == "mean_reversion"
                else "quarterly"
            ),
            "reversion_sizing": "capped_entry_single_highest_z_funding_sale"
            if request.mode == "mean_reversion"
            else None,
            "reversion_threshold": request.reversion_entry_z
            if request.mode == "mean_reversion"
            and request.reversion_entry_z == request.reversion_exit_z
            else None,
            "reversion_entry_z": request.reversion_entry_z,
            "reversion_exit_z": request.reversion_exit_z,
            "reversion_exit_mode": request.reversion_exit_mode,
            "reversion_trailing_gap": request.reversion_trailing_gap,
            "reversion_entry_cap": 0.25 if request.mode == "mean_reversion" else None,
            "reversion_entry_floor": "min(0.10, 1/tradable_active_assets)"
            if request.mode == "mean_reversion"
            else None,
            "reversion_funding_target": "minimum_entry"
            if request.mode == "mean_reversion"
            else None,
            "reversion_funding_min_z": request.reversion_funding_min_z
            if request.mode == "mean_reversion"
            else None,
            "reversion_cash_first_sizing": request.mode == "mean_reversion",
            "reversion_max_funding_positions": 1
            if request.mode == "mean_reversion"
            else None,
            "tax_spread_and_market_impact_included": False,
        },
        "mode": request.mode,
        "notices": history_notices(assets, histories, request, days[first]),
        "final_portfolio": {
            "date": days[-1],
            "initial_capital": request.initial_capital,
            "total": wealths()["strategy"] * scale,
            "cash": books["strategy"][1] * scale,
            "sleeves": [
                {
                    "id": name,
                    "value": float(etf_values[j] * scale),
                    "cash": float(etf_cash[j] * scale),
                    "risk_on": bool(etf_risk_on[j]),
                    "quantity": float(etf_values[j] * scale / execution_prices[-1, 0]),
                }
                for j, name in enumerate(etf_switch.SLEEVE_NAMES)
            ]
            if request.mode == "etf_switch"
            else None,
            "positions": [
                {
                    "id": a["id"],
                    "name": a["name"],
                    "whole_shares": bool(whole[j]),
                    "quantity": int(
                        round(books["strategy"][0][j] * scale / execution_prices[-1, j])
                    )
                    if whole[j]
                    else float(
                        books["strategy"][0][j] * scale / execution_prices[-1, j]
                    ),
                    "value": float(books["strategy"][0][j] * scale),
                    "weight": float(books["strategy"][0][j] / wealths()["strategy"]),
                }
                for j, a in enumerate(assets)
            ],
        },
        "transactions": transactions,
        "assets": [{"id": a["id"], "name": a["name"]} for a in assets],
        "observations": len(equity) - 1,
        "completed_quarters": len(completed),
        "equity": equity,
        "metrics": metrics,
        "folds": folds,
    }


def portfolio_validation(request):
    if len(set(request.asset_ids)) != len(request.asset_ids):
        raise HTTPException(422, "Un actif ne peut figurer qu’une fois.")
    with connect() as connection:
        ids = [*request.asset_ids]
        if request.benchmark_asset_id and request.benchmark_asset_id not in ids:
            ids.append(request.benchmark_asset_id)
        assets = []
        for identifier in ids:
            asset = connection.execute(
                "SELECT * FROM assets WHERE id=?", (identifier,)
            ).fetchone()
            if asset is None:
                raise HTTPException(404, f"Actif introuvable : {identifier}")
            if (
                request.mode == "momentum_rotation"
                and identifier in request.asset_ids
                and (asset["category"] != "stock" or asset["metric"] != "price")
            ):
                raise HTTPException(
                    422,
                    f"{asset['name']} : la rotation momentum exige des actions cotées.",
                )
            if (
                request.mode != "mean_reversion"
                or identifier == request.benchmark_asset_id
            ) and (
                asset["category"] not in ("stock", "etf", "crypto")
                or asset["frequency"] != "daily"
            ):
                raise HTTPException(
                    422,
                    f"{asset['name']} : seuls les actions, ETF et cryptos à historique quotidien sont admis.",
                )
            assets.append(asset)
        loaded = load_histories(
            connection,
            assets,
            include_benchmark=not request.benchmark_asset_id,
            allow_cached=True,
        )
        if loaded is None:
            return {"status": "pending"}
        histories, benchmark, native_histories = loaded
        histories = [
            h if a["metric"] == "price" else {}
            for a, h in zip(assets, histories, strict=True)
        ]
        signal_histories = [
            native if asset["metric"] == "price" else {}
            for asset, native in zip(assets, native_histories, strict=True)
        ]
        if request.benchmark_asset_id:
            benchmark = histories[ids.index(request.benchmark_asset_id)]
        execution_histories = None
        cash_distributions = None
        benchmark_asset = (
            assets[ids.index(request.benchmark_asset_id)]
            if request.benchmark_asset_id
            else None
        )
        if request.whole_shares:
            execution_histories, cash_distributions = [], []
            # Convert raw closes and dividend payments with the same historical FX.
            for j, a in enumerate(assets):
                fx = {
                    d: histories[j][d] / value
                    for d, value in native_histories[j].items()
                    if d in histories[j]
                }
                raw = {
                    r["date"]: r["value"] * fx[r["date"]]
                    for r in connection.execute(
                        "SELECT date,value FROM price_observations WHERE asset_id=?",
                        (a["id"],),
                    )
                    if r["date"] in fx and math.isfinite(r["value"]) and r["value"] > 0
                }
                payouts = {
                    r["date"]: r["amount"] * fx[r["date"]]
                    for r in connection.execute(
                        "SELECT date,amount FROM dividends WHERE asset_id=?", (a["id"],)
                    )
                    if r["date"] in fx
                    and math.isfinite(r["amount"])
                    and r["amount"] > 0
                }
                execution_histories.append(raw)
                cash_distributions.append(payouts)
            benchmark_index = (
                ids.index(request.benchmark_asset_id)
                if request.benchmark_asset_id
                else None
            )
            execution_histories = execution_histories[: len(request.asset_ids)] + [
                execution_histories[benchmark_index]
                if benchmark_index is not None
                else {}
            ]
            cash_distributions = cash_distributions[: len(request.asset_ids)] + [
                cash_distributions[benchmark_index]
                if benchmark_index is not None
                else {}
            ]
        result = validation_data(
            assets[: len(request.asset_ids)],
            histories[: len(request.asset_ids)],
            benchmark,
            request,
            signal_histories=signal_histories[: len(request.asset_ids)],
            execution_histories=execution_histories,
            cash_distributions=cash_distributions,
            benchmark_asset=benchmark_asset,
        )
        result["benchmark_name"] = (
            assets[ids.index(request.benchmark_asset_id)]["name"]
            if request.benchmark_asset_id
            else "S&P 500 · dividendes réinvestis"
        )
        return result
