import numpy as np
import pandas as pd
import pytest
from fastapi import HTTPException

from investor.portfolio import seasons


def prices():
    index = pd.bdate_range("2006-01-02", "2026-12-16")
    return pd.DataFrame(
        np.exp(
            np.random.default_rng(42)
            .normal(0.0002, 0.01, (len(index), 6))
            .cumsum(axis=0)
        ),
        index=index,
        columns=seasons.SYMBOLS,
    )


def test_filter_and_execution():
    frame = prices()
    frame.iloc[:, :] = np.arange(1, len(frame) + 1)[:, None] * np.ones((1, 6))
    frame["TLT"] = frame.TLT[::-1].values
    result = seasons.run(
        frame, seasons.SeasonsRequest(strategy="trend", period="credit")
    )
    first = result["reviews"][0]
    assert first["weights"] == [0.3, 0, 0.15, 0.075, 0.075, 0]
    assert first["execution"] == result["days"][1]
    assert result["equity"][0] == 100
    assert result["equity"][1] == pytest.approx(100 / (1 + 0.6 * 0.0012))
    assert result["cash"] > 0
    assert result["days"][-1] == "2009-03-31"


def test_contributions():
    p = prices().values[-253:]
    cov = np.cov(np.diff(np.log(p), axis=0), rowvar=False)
    w = seasons.parity(p)
    assert w.sum() == pytest.approx(1)
    np.testing.assert_allclose(w * (cov @ w), w @ cov @ w / 6, rtol=0.0001)


@pytest.mark.parametrize("strategy", ["trend", "parity"])
def test_causality_and_simulation(strategy):
    frame = prices()
    req = seasons.SeasonsRequest(strategy=strategy)
    original = seasons.run(frame, req)
    frame.iloc[-50:] *= 1.2
    revised = seasons.run(frame, req)
    assert original["equity"][:-50] == revised["equity"][:-50]
    assert sum(original["weights"]) + original["cash"] / original["strategy"][
        "total"
    ] == pytest.approx(1)
    req = seasons.SeasonsRequest(strategy=strategy, period="3", seed=19)
    assert seasons.run(frame, req) == seasons.run(frame, req)
    assert (
        seasons.run(frame, req)["equity"]
        != seasons.run(frame, req.model_copy(update={"seed": 20}))["equity"]
    )


def test_cache_survives_failed_refresh(tmp_path, monkeypatch):
    monkeypatch.setattr(seasons.db, "DATA_DIR", tmp_path)
    monkeypatch.setattr(seasons, "download", prices)
    first = seasons.history(False)
    monkeypatch.setattr(seasons, "download", lambda: prices().iloc[:1])
    with pytest.raises(HTTPException):
        seasons.history(True)
    np.testing.assert_array_equal(first.values, seasons.history(False).values)


@pytest.mark.parametrize("strategy", ["trend", "parity"])
def test_comparison_metrics(strategy):
    result = seasons.run(
        prices(), seasons.SeasonsRequest(strategy=strategy, period="3")
    )
    dates = pd.DatetimeIndex(result["days"])
    boundaries = [
        dates.searchsorted(dates[0] + pd.DateOffset(months=3 * i)) for i in range(13)
    ]
    boundaries = [i for i in boundaries if i < len(dates)]
    assert result["completed_quarters"] == len(boundaries) - 1
    curve = np.array(result["equity"])
    reference = np.array(result["reference"])
    q = curve[boundaries[1:]] / curve[boundaries[:-1]] - 1
    b = reference[boundaries[1:]] / reference[boundaries[:-1]] - 1
    m = result["strategy"]
    assert m["positive_quarters"] == (q > 0).sum()
    assert m["winning_quarters"] == (q > b).sum()
    assert m["worst_quarter"] == pytest.approx(q.min())
    assert m["cost_eur"] == pytest.approx(sum(t["fee"] for t in result["reviews"]))
    assert m["annual_turnover"] > 0
    assert 0 < m["market_exposure"] <= 1
    assert result["benchmark"]["market_exposure"] == 1
    assert result["benchmark"]["annual_turnover"] == 0
    changes = np.diff(curve) / curve[:-1]
    assert m["sharpe"] == pytest.approx(
        changes.mean() / changes.std(ddof=1) * np.sqrt(252)
    )


def test_short_cash_path():
    frame = prices()
    frame.iloc[:, :] = 1
    result = seasons.run(
        frame, seasons.SeasonsRequest(strategy="trend", period="covid")
    )
    assert result["completed_quarters"] == 0
    row = result["strategy"]
    assert row["worst_quarter"] is row["sharpe"] is None
    assert row["market_exposure"] == row["annual_turnover"] == row["cost_eur"] == 0
