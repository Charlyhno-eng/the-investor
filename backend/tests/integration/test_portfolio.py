import math
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from investor import db
from investor.api import app


@pytest.fixture
def local(tmp_path, monkeypatch):
    monkeypatch.setattr(db, "DATA_DIR", tmp_path)
    with db.connect() as connection:
        connection.execute(
            "INSERT OR REPLACE INTO reference_imports VALUES ('EURUSD=X',strftime('%Y-%m-%dT%H:%M:%SZ','now'))"
        )
        connection.executemany(
            "INSERT INTO reference_observations VALUES ('EURUSD=X',?,1.25)",
            [
                (day,)
                for day in [
                    "2025-09-25",
                    *[
                        (date.today() - timedelta(days=i)).isoformat()
                        for i in range(45)
                    ],
                ]
            ],
        )
    return TestClient(app)


def seed(asset_id, sign=1, raw=100, category="stock"):
    points = []
    value = 100.0
    for i in range(35):
        value *= math.exp(sign * 0.01 * math.sin(i))
        day = (date.today() - timedelta(days=40 - i)).isoformat()
        points.append((asset_id, day, value))
    db.save(
        [
            (
                asset_id,
                asset_id,
                category,
                "yield" if category == "bond" else "price",
                "USD",
                "daily",
                "test",
                "https://example.com",
            )
        ],
        points,
        "test:" + asset_id,
    )
    with db.connect() as connection:
        connection.executemany(
            "INSERT INTO price_observations VALUES (?,?,?)",
            [(p[0], p[1], raw) for p in points],
        )


def test_valuation_uses_current_unadjusted_prices_and_correlations_use_returns(local):
    seed("a", raw=20)
    seed("b", sign=-1, raw=40)
    r = local.post(
        "/api/portfolio/analytics",
        json={
            "holdings": [
                {"asset_id": "a", "quantity": 2},
                {"asset_id": "b", "quantity": 1},
            ]
        },
    ).json()
    assert r["status"] == "ready"
    assert r["total_usd"] == 80
    assert r["currency"] == "EUR"
    assert r["total"] == 64
    assert [p["weight"] for p in r["positions"]] == [0.5, 0.5]
    assert r["correlation"]["observations"] == 34
    assert r["correlation"]["matrix"][0][0] == pytest.approx(1)
    assert r["correlation"]["matrix"][0][1] == pytest.approx(-1)
    assert r["correlation"]["matrix"][1][0] == pytest.approx(-1)


def test_constant_series_and_missing_overlap_are_null(local):
    seed("a", sign=0)
    seed("b")
    r = local.post(
        "/api/portfolio/analytics",
        json={
            "holdings": [
                {"asset_id": "a", "quantity": 0.5},
                {"asset_id": "b", "quantity": 2},
            ]
        },
    ).json()
    assert r["correlation"]["matrix"][0] == [None, None]
    with db.connect() as connection:
        connection.execute("DELETE FROM observations WHERE asset_id='b'")
    r = local.post(
        "/api/portfolio/analytics",
        json={
            "holdings": [
                {"asset_id": "a", "quantity": 0.5},
                {"asset_id": "b", "quantity": 2},
            ]
        },
    ).json()
    assert r["correlation"]["observations"] == 0
    assert r["correlation"]["matrix"] == [[None, None], [None, None]]


def test_invalid_quantities_duplicates_and_rate_exclusion(local):
    seed("bond", category="bond")
    assert (
        local.post(
            "/api/portfolio/analytics",
            json={"holdings": [{"asset_id": "bond", "quantity": -1}]},
        ).status_code
        == 422
    )
    assert (
        local.post(
            "/api/portfolio/analytics",
            json={"holdings": [{"asset_id": "bond", "quantity": 1}] * 2},
        ).status_code
        == 422
    )
    r = local.post(
        "/api/portfolio/analytics",
        json={"holdings": [{"asset_id": "bond", "quantity": 1}]},
    ).json()
    assert r["positions"] == []
    assert r["excluded"][0]["id"] == "bond"
    assert (
        local.post("/api/portfolio/analytics", json={"holdings": []}).json()[
            "total_usd"
        ]
        == 0
    )


def test_monthly_series_align_by_completed_month_and_indices_are_not_valued(local):
    assets = [
        (
            "stock",
            "Stock",
            "stock",
            "price",
            "USD",
            "daily",
            "test",
            "https://example.com",
        ),
        (
            "index",
            "Index",
            "commodity",
            "price",
            "(2010=100)",
            "monthly",
            "test",
            "https://example.com",
        ),
    ]
    points = []
    for month in range(1, 10):
        value = math.exp(month * 0.1 + math.sin(month) * 0.05) * 100
        points.extend(
            [
                ("stock", f"2025-{month:02d}-25", value),
                ("index", f"2025-{month:02d}-01", value),
            ]
        )
    db.save(assets, points, "test-monthly")
    with db.connect() as connection:
        connection.execute(
            "INSERT INTO price_observations VALUES ('stock','2025-09-25',100)"
        )
    result = local.post(
        "/api/portfolio/analytics",
        json={
            "holdings": [
                {"asset_id": "stock", "quantity": 2},
                {"asset_id": "index", "quantity": 3},
            ],
            "years": 3,
        },
    ).json()
    assert result["correlation"]["frequency"] == "monthly"
    assert result["correlation"]["observations"] == 8
    assert result["correlation"]["matrix"][0][1] == pytest.approx(1)
    assert result["total_usd"] == 200
    assert result["excluded"][0]["id"] == "index"


def test_currency_conversion_uses_last_known_rate_not_a_future_rate(local):
    seed("a", raw=100)
    with db.connect() as connection:
        connection.execute("DELETE FROM reference_observations")
        last = connection.execute(
            "SELECT MAX(date) FROM price_observations"
        ).fetchone()[0]
        previous = (date.fromisoformat(last) - timedelta(days=2)).isoformat()
        future = (date.fromisoformat(last) + timedelta(days=1)).isoformat()
        connection.executemany(
            "INSERT INTO reference_observations VALUES (?,?,?)",
            [("EURUSD=X", previous, 1.25), ("EURUSD=X", future, 2)],
        )
        connection.execute(
            "INSERT OR REPLACE INTO reference_imports VALUES ('EURUSD=X',strftime('%Y-%m-%dT%H:%M:%SZ','now'))"
        )
    body = {"holdings": [{"asset_id": "a", "quantity": 2}], "currency": "EUR"}
    result = local.post("/api/portfolio/analytics", json=body).json()
    assert result["currency"] == "EUR"
    assert result["total"] == 160
    assert result["total_usd"] == 200
    assert result["positions"][0]["value"] == 160
    assert result["positions"][0]["price"] == 80
    assert result["positions"][0]["fx_date"] == previous
    assert result["positions"][0]["weight"] == 1
    with db.connect() as connection:
        connection.execute(
            "DELETE FROM reference_observations WHERE date=?", (previous,)
        )
        connection.execute(
            "INSERT INTO reference_observations VALUES ('EURUSD=X',?,1.1)",
            ((date.fromisoformat(last) - timedelta(days=8)).isoformat(),),
        )
    result = local.post("/api/portfolio/analytics", json=body).json()
    assert result["positions"] == []
    assert "Change EUR indisponible" in result["excluded"][0]["reason"]
    body["currency"] = "USD"
    assert local.post("/api/portfolio/analytics", json=body).status_code == 422


def test_missing_display_currency_rate_is_queued_and_empty_portfolio_needs_no_rate(
    local,
):
    seed("a")
    with db.connect() as connection:
        connection.execute("DELETE FROM reference_imports")
        connection.execute("DELETE FROM reference_observations")
    body = {"holdings": [{"asset_id": "a", "quantity": 1}]}
    assert local.post("/api/portfolio/analytics", json=body).json() == {
        "status": "pending"
    }
    with db.connect() as connection:
        assert (
            connection.execute("SELECT symbol FROM import_jobs").fetchone()[0]
            == "EURUSD=X"
        )
    result = local.post(
        "/api/portfolio/analytics", json={"holdings": [], "currency": "EUR"}
    ).json()
    assert result["currency"] == "EUR"
    assert result["total"] == 0


def test_sp500_reference_is_in_correlation_without_becoming_a_position(local):
    seed("a")
    with db.connect() as connection:
        connection.execute(
            "INSERT OR REPLACE INTO reference_imports VALUES ('^SP500TR',strftime('%Y-%m-%dT%H:%M:%SZ','now'))"
        )
        connection.execute(
            "INSERT INTO reference_observations SELECT '^SP500TR',date,value FROM observations WHERE asset_id='a'"
        )
    result = local.post(
        "/api/portfolio/analytics",
        json={
            "holdings": [{"asset_id": "a", "quantity": 2}],
            "include_benchmark": True,
        },
    ).json()
    assert result["status"] == "ready"
    assert [p["id"] for p in result["positions"]] == ["a"]
    assert [a["id"] for a in result["correlation"]["assets"]] == ["^SP500TR", "a"]
    assert result["correlation"]["matrix"][1][1] == pytest.approx(1)
    assert result["correlation"]["matrix"][0][1] == pytest.approx(1)
    assert result["total_usd"] == 200


def test_five_hundred_holdings_are_valued_and_correlated(local):
    """The chart's dense mode must also be reachable with real API holdings."""
    ids = [f"dense-{i}" for i in range(500)]
    days = [(date.today() - timedelta(days=40 - i)).isoformat() for i in range(35)]
    points = [
        (asset_id, day, 100 * math.exp(0.01 * math.sin(i)))
        for asset_id in ids
        for i, day in enumerate(days)
    ]
    db.save(
        [
            (
                asset_id,
                asset_id,
                "stock",
                "price",
                "USD",
                "daily",
                "test",
                "https://example.com",
            )
            for asset_id in ids
        ],
        points,
        "dense-test",
    )
    with db.connect() as connection:
        connection.executemany("INSERT INTO price_observations VALUES (?,?,?)", points)
    response = local.post(
        "/api/portfolio/analytics",
        json={"holdings": [{"asset_id": asset_id, "quantity": 1} for asset_id in ids]},
    )
    assert response.status_code == 200
    result = response.json()
    assert result["status"] == "ready"
    assert len(result["positions"]) == 500
    assert sum(p["weight"] for p in result["positions"]) == pytest.approx(1)
    assert len(result["correlation"]["matrix"]) == 500
    assert all(len(row) == 500 for row in result["correlation"]["matrix"])
    assert result["correlation"]["matrix"][0][-1] == pytest.approx(1)


def test_positions_skip_histories_and_benchmark_until_correlations_are_requested(
    local, monkeypatch
):
    from contextlib import contextmanager

    from investor.portfolio import service

    seed("a", raw=20)
    statements = []

    @contextmanager
    def traced_connection():
        with db.connect() as connection:
            connection.set_trace_callback(statements.append)
            yield connection

    monkeypatch.setattr(service, "connect", traced_connection)
    body = {
        "holdings": [{"asset_id": "a", "quantity": 2}],
        "include_correlation": False,
        "include_benchmark": True,
    }
    result = local.post("/api/portfolio/analytics", json=body).json()
    assert result["status"] == "ready"
    assert result["total"] == 32
    assert result["correlation"] is None
    assert not any("FROM observations" in query for query in statements)
    assert not any("^SP500TR" in query for query in statements)
    with db.connect() as connection:
        assert connection.execute("SELECT COUNT(*) FROM import_jobs").fetchone()[0] == 0
    body["include_correlation"] = True
    assert local.post("/api/portfolio/analytics", json=body).json() == {
        "status": "pending"
    }


@pytest.mark.parametrize("job_status", [None, "queued", "running", "failed"])
def test_cached_fx_serves_positions_while_refresh_is_queued_or_failing(
    local, job_status
):
    seed("a", raw=20)
    with db.connect() as connection:
        connection.execute(
            "UPDATE reference_imports SET updated_at='2000-01-01T00:00:00Z'"
        )
        if job_status:
            connection.execute(
                "INSERT INTO import_jobs(symbol,category,status) VALUES ('EURUSD=X','reference',?)",
                (job_status,),
            )
    body = {
        "holdings": [{"asset_id": "a", "quantity": 2}],
        "include_correlation": False,
    }
    for _ in range(2):
        result = local.post("/api/portfolio/analytics", json=body).json()
        assert result["status"] == "ready"
        assert result["total"] == 32
    with db.connect() as connection:
        jobs = connection.execute("SELECT symbol,status FROM import_jobs").fetchall()
    assert len(jobs) == 1
    assert jobs[0]["symbol"] == "EURUSD=X"
    assert jobs[0]["status"] == (job_status or "queued")


def test_intraday_quotes_convert_currency_and_skip_unsupported_assets(
    local, monkeypatch
):
    from concurrent.futures import Future
    from datetime import UTC, datetime

    from investor.portfolio import live

    seed("yf-us")
    seed("yf-eu")
    seed("yf-bond", category="bond")
    seed("yf-unavailable")
    with db.connect() as connection:
        connection.execute("UPDATE assets SET source='yahoo'")
        connection.execute("UPDATE assets SET unit='EUR' WHERE id='yf-eu'")
    stamp = datetime(2025, 9, 25, 16, tzinfo=UTC)
    requested = []

    def quote(symbol):
        requested.append(symbol)
        future = Future()
        price = {"US": (stamp, 125, "USD"), "EU": (stamp, 54, "EUR")}
        future.set_result(price.get(symbol))
        return future

    monkeypatch.setattr(live, "_quote", quote)
    result = local.post(
        "/api/portfolio/live-quotes",
        json={"asset_ids": ["yf-us", "yf-eu", "yf-bond", "yf-unavailable", "yf-us"]},
    )
    assert result.status_code == 200
    assert set(requested) == {"US", "EU", "UNAVAILABLE"}
    quotes = {item["id"]: item for item in result.json()["quotes"]}
    assert quotes == {
        "yf-us": {
            "id": "yf-us",
            "price": 100,
            "time": stamp.isoformat(),
            "market_date": "2025-09-25",
            "fx_date": "2025-09-25",
        },
        "yf-eu": {
            "id": "yf-eu",
            "price": 54,
            "time": stamp.isoformat(),
            "market_date": "2025-09-25",
            "fx_date": None,
        },
    }


def test_account_history_uses_raw_closes_and_known_exchange_rates(local):
    db.save(
        [
            (
                "a",
                "Action",
                "stock",
                "price",
                "USD",
                "daily",
                "test",
                "https://example.com",
            )
        ],
        [("a", "2025-09-24", 500.0), ("a", "2025-09-26", 600.0)],
        "test:a",
    )
    with db.connect() as connection:
        connection.executemany(
            "INSERT INTO price_observations VALUES (?,?,?)",
            [("a", "2025-09-24", 125.0), ("a", "2025-09-26", 150.0)],
        )
    response = local.post(
        "/api/portfolio/account-history",
        json={"asset_ids": ["a", "unknown"], "start": "2025-09-26"},
    )
    assert response.status_code == 200
    assert response.json() == {
        "status": "ready",
        "histories": {"a": [["2025-09-26", 120.0]]},
        "unavailable": ["unknown"],
    }
    with db.connect() as connection:
        connection.execute(
            "INSERT INTO dividends(asset_id,date,amount) VALUES ('a','2025-09-26',5)"
        )
    payload = local.post(
        "/api/portfolio/account-history",
        json={"asset_ids": ["a"], "start": "2025-09-26", "attribution": True},
    ).json()
    assert payload["breakdown"]["a"]["factors"] == {"2025-09-26": 0.8}
    assert payload["breakdown"]["a"]["dividends"] == {"2025-09-26": 4.0}
