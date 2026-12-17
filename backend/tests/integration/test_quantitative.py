import numpy as np
import pytest
from support import seed

from investor.portfolio.quantitative import purchases, target
from investor.portfolio.robustness import Audit, audit


def test_plan(client):
    http, days = client
    seed(days, "a")
    seed(days, "b", sign=-1)
    response = http.post(
        "/api/portfolio/quantitative",
        json={
            "holdings": [
                {"asset_id": k, "quantity": 2 if k == "a" else 1} for k in "ab"
            ],
            "locked_asset_ids": ["a"],
        },
    )
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["status"] == "ready"
    assert sum(data["components"]) == pytest.approx(1)
    for k in ["risk", "classic", "robust", "target"]:
        assert sum(r[k] for r in data["rows"]) == pytest.approx(1)
    assert next(r for r in data["rows"] if r["id"] == "a")["buy"] == 0
    assert sum(r["buy"] * r["price"] for r in data["rows"]) + data["cash"] + data[
        "fees"
    ] == pytest.approx(1000)


def test_solvers():
    cov = np.diag([1.0, 4.0])
    assert target(cov) == pytest.approx([0.8, 0.2])
    for goal in ["risk", "diversify", "sharpe"]:
        assert target(cov, goal, np.array([1.0, 2.0])) == pytest.approx(
            [2 / 3, 1 / 3], abs=0.0001
        )
    q = purchases(
        np.array([50, 50]),
        np.array([60.0, 1000.0]),
        np.array([True, False]),
        np.array([True, True]),
        np.array([0.8, 0.2]),
        101,
        0.01,
    )
    assert q == pytest.approx([1, 0.04])


def test_audit():
    paths = np.cumprod(
        1 + np.random.default_rng(1).normal(0.001, 0.01, (401, 4)), axis=0
    )
    report = audit(Audit(equity=paths.tolist(), effective=3))
    assert 0 <= report["dsr"] <= report["psr"] <= 1
    assert 0 <= report["pbo"] <= 1
    assert len(report["folds"]) == 4
    assert report["interval"][0] < report["interval"][1]
    assert audit(Audit(equity=paths[:, :1].tolist()))["pbo"] is None


def test_one_asset_and_small_budget(client):
    http, days = client
    seed(days, "a")
    data = http.post(
        "/api/portfolio/quantitative",
        json={"holdings": [{"asset_id": "a", "quantity": 1}], "amount": 1},
    ).json()
    assert data["cash"] == 1
    assert data["dimensions"] == pytest.approx(1)
    assert data["rows"][0]["robust"] == 1
    assert data["rows"][0]["buy"] == 0


def test_audit_rejects_repeated_paths(client):
    http, _ = client
    response = http.post(
        "/api/portfolio/robustness",
        json={"equity": [[i, 2 * i] for i in range(1, 151)]},
    )
    assert response.status_code == 422
    assert "doublons" in response.json()["detail"]
