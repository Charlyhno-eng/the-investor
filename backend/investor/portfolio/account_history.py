"""Daily closing marks in EUR for the local account journal."""

import math
import re
from datetime import date, timedelta

from fastapi import HTTPException
from pydantic import BaseModel, Field

from investor.assets.comparison import ensure_prices, ensure_references
from investor.db import connect


class AccountHistoryRequest(BaseModel):
    asset_ids: list[str] = Field(max_length=1000)
    start: date
    attribution: bool = False


def account_history(request: AccountHistoryRequest):
    today = date.today()
    if not date(1900, 1, 1) <= request.start <= today:
        raise HTTPException(422, "Date de début historique invalide.")
    lower = (request.start - timedelta(days=7)).isoformat()
    end = today.isoformat()
    with connect() as connection:
        assets, unavailable, symbols = [], [], set()
        pending = False
        requested = dict.fromkeys(request.asset_ids)
        for asset_id in requested:
            asset = connection.execute(
                "SELECT * FROM assets WHERE id=?", (asset_id,)
            ).fetchone()
            if (
                not asset
                or asset["metric"] != "price"
                or asset["frequency"] != "daily"
                or asset["category"] == "bond"
                or (asset["category"] == "commodity" and "2010=100" in asset["unit"])
            ):
                unavailable.append(asset_id)
                continue
            category, unit = asset["category"], asset["unit"]
            currency = unit if category in ("stock", "etf", "currency") else "USD"
            currency = "GBP" if currency == "GBp" else currency
            if not re.fullmatch(r"[A-Z]{3}", currency):
                unavailable.append(asset_id)
                continue
            quoted = category in ("stock", "etf")
            if quoted:
                pending = ensure_prices(connection, asset) or pending
            if currency != "EUR":
                symbols.add("EURUSD=X")
                if currency != "USD":
                    symbols.add(f"{currency}USD=X")
            assets.append((asset_id, category, unit, currency, quoted))
        pending = (
            ensure_references(connection, sorted(symbols), allow_cached=True) or pending
        )
        if pending:
            return {"status": "pending"}

        histories = {}
        breakdown = {}
        for asset_id, category, unit, currency, quoted in assets:
            multiplier = (
                0.01
                if unit == "GBp" or (category == "commodity" and "cents" in unit)
                else 1
            )
            if currency == "EUR":
                rates = "1.0"
                parameters = ()
            else:
                rate = (
                    "(SELECT value FROM reference_observations WHERE symbol=? "
                    "AND date BETWEEN date(p.date,'-7 days') AND p.date AND value>0 "
                    "ORDER BY date DESC LIMIT 1)"
                )
                rates = f"{rate} / {rate}" if currency != "USD" else f"1.0 / {rate}"
                parameters = (
                    (f"{currency}USD=X", "EURUSD=X")
                    if currency != "USD"
                    else ("EURUSD=X",)
                )

            table = "price_observations" if quoted else "observations"
            rows = connection.execute(
                f"SELECT p.date, p.value AS native, p.value * ({rates}) * ? AS value FROM {table} AS p "
                "WHERE p.asset_id=? AND p.date BETWEEN ? AND ? AND p.value>0 ORDER BY p.date",
                (*parameters, multiplier, asset_id, lower, end),
            )
            histories[asset_id] = []
            factors = {}
            for row in rows:
                value = row["value"]
                if value is not None and math.isfinite(value) and value > 0:
                    histories[asset_id].append([row["date"], value])
                    if request.attribution:
                        factors[row["date"]] = value / row["native"]
            if not request.attribution:
                continue
            coverage = (
                connection.execute(
                    "SELECT first_date,last_date FROM dividend_imports WHERE asset_id=?",
                    (asset_id,),
                ).fetchone()
                if quoted
                else None
            )
            dividends = {}
            if quoted:
                for event in connection.execute(
                    "SELECT date,amount FROM dividends WHERE asset_id=? AND date BETWEEN ? AND ?",
                    (asset_id, lower, end),
                ):
                    day = event["date"]
                    dividends[day] = (
                        event["amount"] * factors[day] if day in factors else None
                    )
            breakdown[asset_id] = {
                "factors": factors,
                "dividends": dividends,
                "quoted": quoted,
                "coverage": list(coverage) if coverage else None,
            }
        result = {"status": "ready", "histories": histories, "unavailable": unavailable}
        if request.attribution:
            result["breakdown"] = breakdown
        return result
