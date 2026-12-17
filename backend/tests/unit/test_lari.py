import numpy as np
import pandas as pd
import pytest

from investor.portfolio import lari


def frame():
    dates = pd.bdate_range("2017-01-02", "2025-01-02")
    prices = pd.DataFrame(index=dates)
    prices["GEL"] = 0.3
    prices[lari.INDEX] = 100.0
    for s in lari.STOCKS:
        prices[s] = 50.0
        prices["adj" + s] = 50.0
        prices["div" + s] = 0.0
    return prices


def test_independent_states_and_transfer():
    state, weights = lari.targets(
        np.zeros(6, dtype=bool), [2.0, 2.4, 1.99, 0, -1, None]
    )
    assert weights.tolist() == [0.375, 0.0625, 0.0625, 0.125, 0.125, 0.125, 0.125]
    state, weights = lari.targets(state, [0.0, 0.01, 1.0, 1.0, 1.0, 1.0])
    assert weights.tolist() == [0.3125, 0.125, 0.0625, 0.125, 0.125, 0.125, 0.125]
    assert lari.targets(state, [None] * 6)[1].tolist() == weights.tolist()


def test_close_after_signal_and_cash_dividend():
    prices = frame()
    prices.iloc[-10, prices.columns.get_loc("adjAI.PA")] = 110.0
    prices.iloc[-9, prices.columns.get_loc("AI.PA")] = 55.0
    prices.iloc[-9, prices.columns.get_loc("divAI.PA")] = 1.0
    result = lari.run(prices, lari.LariRequest(period="1", fee=0))
    first, sale, restore = result["reviews"]
    assert first["weights"] == [0.25] + [0.125] * 6
    assert sale["signal"] == result["days"][-10]
    assert sale["execution"] == result["days"][-9]
    assert sale["weights"][:2] == [0.3125, 0.0625]
    assert restore["execution"] == result["days"][-8]
    assert restore["weights"] == first["weights"]
    assert result["equity"][-9] == pytest.approx(101.5)
    assert result["reference"][-1] == pytest.approx(100)
    assert result["strategy"]["annual_turnover"] > 0
    assert result["benchmark"]["annual_turnover"] == 0


def test_fractional_currency_whole_stocks_and_fees():
    prices = np.array([0.31, 130, 220, 750, 250, 450, 50])
    units, cash, fee, turn = lari.allocate(
        np.zeros(7), 10000, prices, np.array([0.25] + [0.125] * 6), 0.005
    )
    assert units[0] != int(units[0])
    assert (units[1:] == np.floor(units[1:])).all()
    assert cash >= 0
    assert cash + units @ prices + fee == pytest.approx(10000)
    assert fee == pytest.approx(10000 * turn * 0.005)


def test_random_path_and_historical_causality():
    prices = frame()
    prices["GEL"] = np.exp(
        np.random.default_rng(42).normal(0, 0.01, len(prices)).cumsum()
    )
    req = lari.LariRequest(period="1", seed=0)
    assert lari.run(prices, req) == lari.run(prices, req)
    hist = lari.LariRequest(period="1")
    before = lari.run(prices, hist)
    prices.iloc[-1, prices.columns.get_loc("adjHO.PA")] = 500.0
    after = lari.run(prices, hist)
    assert before["equity"] == after["equity"]
    assert before["reviews"] == after["reviews"]
    assert after["next_weights"][0] == 0.3125


def test_dividend_between_common_closes_and_api(client, monkeypatch):
    http, _ = client
    prices = frame()
    prices.iloc[-3, prices.columns.get_loc("ASML.AS")] = np.nan
    prices.iloc[-3, prices.columns.get_loc("divAI.PA")] = 2.0
    monkeypatch.setattr(lari, "history", lambda: prices)
    response = http.post("/api/portfolio/lari", json={"period": "1", "fee": 0})
    assert response.status_code == 200
    data = response.json()
    assert data["strategy"]["total"] == pytest.approx(10050)
    assert data["benchmark"]["total"] == pytest.approx(10000)
    assert data["symbols"] == list(lari.SYMBOLS)


def test_index_returns_and_joint_sampling():
    prices = frame()
    prices[lari.INDEX] = np.linspace(100, 200, len(prices))
    result = lari.run(prices, lari.LariRequest(period="1"))
    start = result["days"][0]
    assert result["reference"] == pytest.approx(
        100 * prices.loc[start:, lari.INDEX].to_numpy() / prices.loc[start, lari.INDEX]
    )
    assert result["strategy"]["winning_quarters"] == 0
    assert result["benchmark"]["cost_eur"] == 0
    prices["GEL"] = prices[lari.INDEX]
    sim = lari.run(prices, lari.LariRequest(period="1", seed=3, fee=0))
    assert np.asarray(sim["equity"])[1:] == pytest.approx(
        75 + 25 * np.asarray(sim["reference"])[1:] / sim["reference"][1]
    )


def test_removed_portfolios(client):
    http, _ = client
    assert (
        http.post("/api/portfolio/seasons", json={"strategy": "trend"}).status_code
        == 404
    )


def test_reinforced_band_caps_and_direct_crossings():
    state, w = lari.targets(np.zeros(6), [-1.5, -1.51, -3, 2, 0, None])
    assert w[1:].tolist() == [0.125, 0.175, 0.175, 0.0625, 0.125, 0.125]
    state, w = lari.targets(state, [None, 1, 1.01, -2, 0, 0])
    assert w[1:].tolist() == [0.125, 0.175, 0.125, 0.175, 0.125, 0.125]
    assert lari.targets(state, [2] * 6)[1][1:].tolist() == [0.0625] * 6
    assert lari.targets(state, [-2] * 6)[1] == pytest.approx([0] + [1 / 6] * 6)


def test_dividends_and_rounding_buy_gel_with_fees():
    f = frame()
    f["AI.PA"] = 130.0
    f.loc[f.index[-2], "divAI.PA"] = 10.0
    req = lari.LariRequest(period="1")
    before = lari.run(f, req)
    f.loc[f.index[-1], "GEL"] *= 2
    after = lari.run(f, req)
    assert after["cash"] == 0
    assert after["strategy"]["total"] == pytest.approx(
        before["strategy"]["total"] * (1 + before["weights"][0])
    )
    assert after["strategy"]["cost_eur"] == pytest.approx((10000 + 90) * 0.005 / 1.005)


def test_drift_trims_only_breaching_stock_next_close():
    f = frame()
    f.loc[f.index[-3] :, "AI.PA"] = 100.0
    report = lari.run(f, lari.LariRequest(period="1", fee=0))
    assert report["reviews"][-1]["execution"] == report["days"][-2]
    assert report["weights"][1] <= 0.125
    assert report["weights"][2] * report["strategy"]["total"] == pytest.approx(1250)
