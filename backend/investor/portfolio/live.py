"""Intraday marks for the portfolio tracker, separate from historical series."""

import logging
import math
from collections import OrderedDict
from concurrent.futures import Future, ThreadPoolExecutor, wait
from datetime import UTC, datetime
from threading import Lock
from time import monotonic

import yfinance as yf
from fastapi import HTTPException
from pydantic import BaseModel, Field

from investor.db import connect
from investor.portfolio.service import _latest_fx

log = logging.getLogger(__name__)
_pool = ThreadPoolExecutor(max_workers=8)
_lock = Lock()
Quote = tuple[datetime, float, str]
_quotes: OrderedDict[str, tuple[float, Future[Quote | None]]] = OrderedDict()


class LiveQuotesRequest(BaseModel):
    asset_ids: list[str] = Field(max_length=1000)


def _download(symbol: str) -> Quote | None:
    try:
        ticker = yf.Ticker(symbol)
        frame = ticker.history(
            period="5d",
            interval="5m",
            auto_adjust=False,
            actions=False,
            timeout=5,
        )
        if frame.empty:
            return None
        currency = ticker.get_history_metadata().get("currency")
        if not isinstance(currency, str):
            return None
        for stamp, value in reversed(list(frame["Close"].items())):
            price = float(value)
            if stamp.tzinfo is not None and math.isfinite(price) and price > 0:
                return stamp.to_pydatetime(), price, currency
    except Exception as error:
        log.info("Cours intrajournalier indisponible pour %s : %s", symbol, error)
    return None


def _quote(symbol: str) -> Future[Quote | None]:
    with _lock:
        now = monotonic()
        cached = _quotes.get(symbol)
        if cached and (now - cached[0] < 60 or not cached[1].done()):
            _quotes.move_to_end(symbol)
            return cached[1]
        future = _pool.submit(_download, symbol)
        _quotes[symbol] = now, future
        _quotes.move_to_end(symbol)
        if len(_quotes) > 1024:
            _quotes.popitem(last=False)
        return future


def live_quotes(request: LiveQuotesRequest):
    ids = list(dict.fromkeys(request.asset_ids))
    if any(not asset_id or len(asset_id) > 120 for asset_id in ids):
        raise HTTPException(422, "Identifiant d’actif invalide.")
    if not ids:
        return {"quotes": []}
    with connect() as connection:
        placeholders = ",".join("?" for _ in ids)
        assets = connection.execute(
            f"SELECT id,unit FROM assets WHERE id IN ({placeholders}) "
            "AND source='yahoo' AND category IN ('stock','etf','crypto') "
            "AND id LIKE 'yf-%'",
            ids,
        ).fetchall()

    futures = {asset["id"]: _quote(asset["id"][3:].upper()) for asset in assets}
    completed, _ = wait(futures.values(), timeout=12)
    intraday = {
        asset_id: future.result()
        for asset_id, future in futures.items()
        if future in completed
    }
    quotes = []
    with connect() as connection:
        for asset in assets:
            quote = intraday.get(asset["id"])
            if not quote:
                continue
            stamp, price, currency = quote
            if (
                currency != asset["unit"]
                or stamp > datetime.now(UTC)
                or currency not in ("EUR", "USD", "GBp")
                and len(currency) != 3
            ):
                continue
            fx_date = None
            if currency != "EUR":
                if currency == "GBp":
                    currency, price = "GBP", price / 100
                day = stamp.date().isoformat()
                eur = _latest_fx(connection, "EUR", day)
                base = (
                    _latest_fx(connection, currency, day) if currency != "USD" else None
                )
                if not eur or (currency != "USD" and not base):
                    continue
                price *= (base["value"] if base else 1) / eur["value"]
                fx_date = min(eur["date"], base["date"]) if base else eur["date"]
            if math.isfinite(price) and price > 0:
                quotes.append(
                    {
                        "id": asset["id"],
                        "price": price,
                        "time": stamp.astimezone(UTC).isoformat(),
                        "market_date": stamp.date().isoformat(),
                        "fx_date": fx_date,
                    }
                )
    return {"quotes": quotes}
