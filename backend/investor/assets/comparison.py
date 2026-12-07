"""Local total-return comparisons. Provider requests run in the import worker."""

import math
import re
from datetime import date

import numpy as np
import yfinance as yf
from fastapi import HTTPException

from investor import db
from investor.portfolio.statistics import curve_metrics

INDEX = "^SP500TR"
EURO = "EURUSD=X"
EURO_ID = "yf-eurusd=x"

# Total-return factor proxies used by the conditional stress model.
STRESS_ETFS = {"SPY", "EFA", "TLT", "HYG", "GLD", "USO", "QQQ"}


def import_reference(symbol):
    if (
        symbol not in STRESS_ETFS
        and symbol not in (INDEX, "^GSPC", "^FCHI", "BTC-USD")
        and not re.fullmatch(r"[A-Z]{3}USD=X", symbol)
    ):
        raise ValueError("Référence non prise en charge")
    yf.set_tz_cache_location(str(db.DATA_DIR / "provider-cache"))
    ticker = yf.Ticker(symbol)
    frame = ticker.history(period="max", interval="1d", auto_adjust=False, timeout=30)
    metadata = ticker.get_history_metadata()
    expected = (
        "ETF"
        if symbol in STRESS_ETFS
        else "CRYPTOCURRENCY"
        if symbol == "BTC-USD"
        else "INDEX"
        if symbol in (INDEX, "^GSPC", "^FCHI")
        else "CURRENCY"
    )
    if frame.empty or metadata.get("instrumentType") != expected:
        raise ValueError("Référence absente ou de type incorrect")
    rows = [
        (symbol, stamp.date().isoformat(), float(value))
        for stamp, value in frame[
            "Adj Close" if symbol in STRESS_ETFS else "Close"
        ].items()
        if math.isfinite(float(value)) and value > 0
    ]
    if not rows:
        raise ValueError("Référence sans observations valides")
    with db.connect() as connection:
        connection.executemany(
            "INSERT OR REPLACE INTO reference_observations VALUES (?,?,?)", rows
        )
        connection.execute(
            "INSERT OR REPLACE INTO reference_imports VALUES (?,strftime('%Y-%m-%dT%H:%M:%SZ','now'))",
            (symbol,),
        )


def compare(
    asset_id: str,
    start: date | None = None,
    end: date | None = None,
    reinvest: bool = True,
):
    if start and end and start > end:
        raise HTTPException(422, "La date de début doit précéder la date de fin")
    with db.connect() as connection:
        asset = connection.execute(
            "SELECT * FROM assets WHERE id=?", (asset_id,)
        ).fetchone()
        if not asset:
            raise HTTPException(404, "Actif introuvable")
        if asset["metric"] == "yield" or asset["category"] == "bond":
            raise HTTPException(
                422, "Une série de taux ne mesure pas une performance totale."
            )
        currency_comparison = asset["category"] == "currency"
        currency = (
            asset["unit"]
            if asset["category"] in ("stock", "etf", "currency")
            else "USD"
        )
        multiplier = 0.01 if currency == "GBp" else 1
        if currency == "GBp":
            currency = "GBP"
        if not re.fullmatch(r"[A-Z]{3}", currency):
            raise HTTPException(422, "Devise de l’actif non prise en charge.")
        lower = start.isoformat() if start else "0001-01-01"
        upper = end.isoformat() if end else "9999-12-31"
        index = EURO if currency_comparison else INDEX if reinvest else "^GSPC"
        local_euro = (
            currency_comparison
            and connection.execute(
                "SELECT 1 FROM observations a JOIN observations e ON e.date=a.date "
                "WHERE a.asset_id=? AND e.asset_id=? AND a.date BETWEEN ? AND ? LIMIT 1 OFFSET 1",
                (asset_id, EURO_ID, lower, upper),
            ).fetchone()
        )
        fx_symbol = f"{currency}USD=X" if currency != "USD" else None
        symbols = ([] if local_euro else [index]) + ([fx_symbol] if fx_symbol else [])
        if ensure_references(connection, symbols, allow_cached=currency_comparison):
            return {"status": "pending"}
        table = "observations"
        if asset["category"] in ("stock", "etf") and not reinvest:
            if ensure_prices(connection, asset):
                return {"status": "pending"}
            table = "price_observations"
        observations = connection.execute(
            f"SELECT date,value FROM {table} WHERE asset_id=? AND date>=? AND date<=? ORDER BY date",
            (asset_id, lower, upper),
        ).fetchall()
        reference_rows = (
            connection.execute(
                "SELECT date,value FROM observations WHERE asset_id=? AND date>=? AND date<=?",
                (EURO_ID, lower, upper),
            )
            if local_euro
            else connection.execute(
                "SELECT date,value FROM reference_observations WHERE symbol=? AND date>=? AND date<=?",
                (index, lower, upper),
            )
        )
        refs = {row["date"]: row["value"] for row in reference_rows}
        fx = (
            None
            if fx_symbol is None
            else {
                row["date"]: row["value"]
                for row in connection.execute(
                    "SELECT date,value FROM reference_observations WHERE symbol=? AND date>=? AND date<=?",
                    (fx_symbol, lower, upper),
                )
            }
        )
        aligned = [
            (
                row["date"],
                row["value"] * multiplier * (fx[row["date"]] if fx is not None else 1),
                refs[row["date"]],
            )
            for row in observations
            if row["date"] in refs and (fx is None or row["date"] in fx)
        ]
        if len(aligned) < 2:
            raise HTTPException(
                422, "Pas assez de dates communes sur cette période (deux au minimum)."
            )
        if any(
            not math.isfinite(a) or a <= 0 or not math.isfinite(b) or b <= 0
            for _, a, b in aligned
        ):
            raise HTTPException(
                422, "La comparaison nécessite des prix strictement positifs."
            )
        base_asset, base_index = aligned[0][1:]
        prices = np.array([[a, b] for _, a, b in aligned])
        changes = prices[1:] / prices[:-1] - 1
        elapsed_years = (
            date.fromisoformat(aligned[-1][0]) - date.fromisoformat(aligned[0][0])
        ).days / 365.25
        periods = 12 if asset["frequency"] == "monthly" else 252
        metrics = {
            key: curve_metrics(
                prices[:, i],
                changes[:, i],
                changes[:, 1],
                elapsed_years,
                periods,
                benchmark=i == 1,
            )
            for i, key in enumerate(("portfolio", "benchmark"))
        }
        return {
            "status": "ready",
            "currency": "USD",
            "metrics": metrics,
            "frequency": asset["frequency"],
            "annualization": periods,
            "observations": len(aligned) - 1,
            "equity": [
                {
                    "time": day,
                    "strategy": a / base_asset * 100,
                    "benchmark": b / base_index * 100,
                }
                for day, a, b in aligned
            ],
            "asset_return": aligned[-1][1] / base_asset - 1,
            "index_return": aligned[-1][2] / base_index - 1,
            "start": aligned[0][0],
            "end": aligned[-1][0],
            "converted": currency != "USD",
            "dividends_reinvested": reinvest and asset["category"] in ("stock", "etf"),
            "reinvest": reinvest,
            "price_proxy": asset["category"] == "commodity",
        }


def ensure_references(connection, symbols, *, allow_cached=False):
    pending = False
    for symbol in symbols:
        available = connection.execute(
            "SELECT 1 FROM reference_imports WHERE symbol=? AND updated_at > strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 hour')",
            (symbol,),
        ).fetchone()
        if available:
            continue
        cached = (
            allow_cached
            and connection.execute(
                "SELECT 1 FROM reference_observations WHERE symbol=? AND value>0 LIMIT 1",
                (symbol,),
            ).fetchone()
            is not None
        )
        job = connection.execute(
            "SELECT status,updated_at FROM import_jobs WHERE symbol=? AND category='reference' ORDER BY id DESC LIMIT 1",
            (symbol,),
        ).fetchone()
        if job and job["status"] == "failed":
            # A new request can retry after a short provider cooldown.
            recent = connection.execute(
                "SELECT ? > strftime('%Y-%m-%dT%H:%M:%SZ','now','-5 minutes')",
                (job["updated_at"],),
            ).fetchone()[0]
            if recent:
                if cached:
                    continue
                raise HTTPException(
                    503,
                    "Une référence de marché ou un taux de change est indisponible. Réessayez dans quelques minutes.",
                )
        if not job or job["status"] not in ("queued", "running"):
            connection.execute(
                "INSERT INTO import_jobs(symbol,category) SELECT ?, 'reference' WHERE NOT EXISTS (SELECT 1 FROM import_jobs WHERE symbol=? AND status IN ('queued','running'))",
                (symbol, symbol),
            )
        pending = pending or not cached
    return pending


def ensure_prices(connection, asset):
    if connection.execute(
        "SELECT 1 FROM price_observations WHERE asset_id=? LIMIT 1", (asset["id"],)
    ).fetchone():
        return False
    if not asset["id"].startswith("yf-"):
        raise HTTPException(422, "Prix hors dividendes indisponibles pour cet actif.")
    symbol = asset["id"][3:].upper()
    job = connection.execute(
        "SELECT status,updated_at FROM import_jobs WHERE symbol=? ORDER BY id DESC LIMIT 1",
        (symbol,),
    ).fetchone()
    if (
        job
        and job["status"] == "failed"
        and connection.execute(
            "SELECT ? > strftime('%Y-%m-%dT%H:%M:%SZ','now','-5 minutes')",
            (job["updated_at"],),
        ).fetchone()[0]
    ):
        raise HTTPException(
            503, "Prix hors dividendes indisponibles. Réessayez dans quelques minutes."
        )
    connection.execute(
        "INSERT INTO import_jobs(symbol,category) SELECT ?,? WHERE NOT EXISTS (SELECT 1 FROM import_jobs WHERE symbol=? AND status IN ('queued','running'))",
        (symbol, asset["category"], symbol),
    )
    return True


def compare_bitcoin(asset_id: str, years: int):
    """Price of one unit of the asset in BTC, indexed on the first shared date."""
    with db.connect() as connection:
        asset = connection.execute(
            "SELECT category FROM assets WHERE id=?", (asset_id,)
        ).fetchone()
        if not asset:
            raise HTTPException(404, "Actif introuvable")
        if asset["category"] != "crypto":
            raise HTTPException(
                422, "Cette comparaison est réservée aux cryptomonnaies."
            )
        local_bitcoin = connection.execute(
            "SELECT 1 FROM observations WHERE asset_id='yf-btc-usd' LIMIT 1"
        ).fetchone()
        if not local_bitcoin and ensure_references(
            connection, ["BTC-USD"], allow_cached=True
        ):
            return {"status": "pending"}
        reference_table, reference_key, reference_id = (
            ("observations", "asset_id", "yf-btc-usd")
            if local_bitcoin
            else ("reference_observations", "symbol", "BTC-USD")
        )
        rows = connection.execute(
            f"""
            SELECT a.date, a.value AS price, b.value AS bitcoin
            FROM observations a
            JOIN {reference_table} b ON a.date=b.date AND b.{reference_key}=?
            WHERE a.asset_id=? AND a.value>0 AND b.value>0
            ORDER BY a.date
            """,
            (reference_id, asset_id),
        ).fetchall()
        points = []
        if rows:
            latest = date.fromisoformat(rows[-1]["date"])
            try:
                lower = latest.replace(year=latest.year - years)
            except ValueError:
                lower = latest.replace(year=latest.year - years, day=28)
            cutoff = lower.isoformat()
            ratios = [
                (row["date"], row["price"] / row["bitcoin"])
                for row in rows
                if row["date"] >= cutoff
                and math.isfinite(row["price"])
                and math.isfinite(row["bitcoin"])
            ]
            if ratios and ratios[0][1] > 0:
                base = ratios[0][1]
                points = [
                    {"time": day, "value": 100 * (ratio / base)}
                    for day, ratio in ratios
                    if math.isfinite(100 * (ratio / base)) and ratio > 0
                ]
        return {"status": "ready", "points": points}
