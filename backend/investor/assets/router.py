"""Read-only asset library and historical data endpoints."""

from datetime import date
from typing import Literal

from fastapi import APIRouter, HTTPException, Query, Request

from investor.assets.catalogue_cache import catalogue
from investor.assets.comparison import compare_bitcoin
from investor.assets.metadata import enrich_asset, history_revision, visible_asset
from investor.db import connect
from investor.imports.catalog import REMOVED_CRYPTO
from investor.responses import series_response

router = APIRouter(prefix="/api", tags=["assets"])


@router.get("/assets")
def get_assets(request: Request):
    return catalogue.response(
        assets,
        request.headers.get("if-none-match"),
        request.headers.get("accept-encoding", ""),
    )


def assets():
    # Keep assets before observations in the join order so SQLite can seek by
    # asset and date for the last quote and the annual bond window.
    with connect() as db:
        db.execute("BEGIN")
        revisions = dict(db.execute("SELECT source, completed_at FROM imports"))
        return [
            enrich_asset(db, row) | {"data_revision": history_revision(revisions, row)}
            for row in db.execute(
                """
          WITH ranking AS (
            SELECT MAX(
              (SELECT MAX(date) FROM observations WHERE asset_id=a.id)
            ) AS end_date FROM assets a
            WHERE a.category='bond' AND a.country_code IS NOT NULL
          ), annual AS (
            SELECT o.asset_id, AVG(o.value) AS average_yield, COUNT(*) AS samples
            FROM ranking r CROSS JOIN assets a CROSS JOIN observations o
            WHERE a.category='bond' AND o.asset_id=a.id
              AND o.date > date(r.end_date, '-1 year')
            GROUP BY o.asset_id
          )
          SELECT a.*,
            (SELECT COUNT(*) FROM observations WHERE asset_id=a.id) AS points,
            (SELECT MAX(updated_at) FROM reference_imports) AS reference_updated_at,
            (SELECT MIN(date) FROM observations WHERE asset_id=a.id) AS first_date,
            o.date AS last_date, o.value AS last_value,
            y.average_yield AS year_average_yield, COALESCE(y.samples,0) AS year_yield_samples,
            r.end_date AS bond_ranking_date
          FROM assets a CROSS JOIN observations o ON o.asset_id=a.id
            AND o.date=(SELECT MAX(date) FROM observations WHERE asset_id=a.id)
          LEFT JOIN annual y ON y.asset_id=a.id CROSS JOIN ranking r
          WHERE (a.category != 'bond' OR a.country_code IS NOT NULL)
            AND a.id NOT IN (?, ?)
          ORDER BY a.category, y.average_yield DESC, a.name, a.id
          """,
                REMOVED_CRYPTO,
            )
            if visible_asset(row)
        ]


@router.get("/assets/{asset_id}/dividends")
def dividends(asset_id: str):
    with connect() as db:
        asset = db.execute(
            "SELECT category,unit FROM assets WHERE id=?", (asset_id,)
        ).fetchone()
        if not asset:
            raise HTTPException(404, "Actif introuvable")
        if asset["category"] != "stock":
            raise HTTPException(422, "Les dividendes concernent les actions uniquement")
        coverage = db.execute(
            "SELECT * FROM dividend_imports WHERE asset_id=?", (asset_id,)
        ).fetchone()
        events = [
            dict(row)
            for row in db.execute(
                "SELECT date AS time,amount,yield_percent FROM dividends WHERE asset_id=? ORDER BY date",
                (asset_id,),
            )
        ]
        return {
            "currency": asset["unit"],
            "coverage": dict(coverage) if coverage else None,
            "events": events,
        }


@router.get("/assets/{asset_id}/bitcoin")
def bitcoin_comparison(asset_id: str, years: int = Query(1, ge=1, le=20)):
    return compare_bitcoin(asset_id, years)


@router.get("/assets/{asset_id}/history", response_model=list[dict[str, str | float]])
def get_history(
    asset_id: str,
    request: Request,
    start: date | None = None,
    end: date | None = None,
    reinvest: bool = True,
):
    return series_response(history(asset_id, start, end, reinvest), request)


def history(
    asset_id: str,
    start: date | None = None,
    end: date | None = None,
    reinvest: bool = True,
):
    if start and end and start > end:
        raise HTTPException(422, "La date de début doit précéder la date de fin")
    with connect() as db:
        asset = db.execute("SELECT * FROM assets WHERE id=?", (asset_id,)).fetchone()
        if not asset:
            raise HTTPException(404, "Actif introuvable")
        # Preserve adjusted histories for analytics; price charts request Close
        # explicitly. Never substitute adjusted prices when Close is missing.
        table = "observations"
        if asset["category"] in ("stock", "etf") and not reinvest:
            from investor.assets.comparison import ensure_prices

            pending = ensure_prices(db, asset)
            if pending:
                # Commit the queued import before returning the error response.
                db.commit()
                raise HTTPException(
                    503,
                    "Import des cours hors dividendes en cours. Réessayez dans un instant.",
                )
            table = "price_observations"
        filters = ["asset_id=?"]
        params = [asset_id]
        if start:
            filters.append("date>=?")
            params.append(start.isoformat())
        if end:
            filters.append("date<=?")
            params.append(end.isoformat())
        where = " AND ".join(filters)
        return [
            {"time": day, "value": value}
            for day, value in db.execute(
                f"SELECT date AS time,value FROM {table} WHERE {where} ORDER BY date",
                params,
            )
        ]


@router.get("/assets/{asset_id}/comparison")
def asset_comparison(
    asset_id: str,
    start: date | None = None,
    end: date | None = None,
    reinvest: bool = True,
):
    from investor.assets.comparison import compare

    return compare(asset_id, start, end, reinvest)


@router.get("/assets/{asset_id}/momentum")
def asset_momentum(asset_id: str, request: Request, benchmark: str | None = None):
    from investor.assets.momentum import momentum

    return series_response(momentum(asset_id, benchmark), request)


@router.get("/momentum")
def momentum_scores(
    request: Request,
    benchmark: str | None = None,
    category: Literal["stock", "crypto", "etf"] = "stock",
):
    from investor.assets.momentum import momentum

    return series_response(momentum(benchmark=benchmark, category=category), request)
