import json

import numpy as np
import pytest

from investor.portfolio import cac40, lari


def test_december_members_and_annual_reranking():
    frame = cac40.history()
    req = lari.LariRequest(period="5", whole_shares=False, fee=0)
    report = cac40.run(frame, req)
    assert len(report["reviews"]) == 5
    for row in report["reviews"]:
        year = row["year"]
        members = cac40.MEMBERS[year]
        assert len(members) == 40
        winners = cac40.estimate(frame, year).nlargest(10)
        assert winners.sum() < 1
        if year == 2025:
            assert set(winners.index) == set(
                "MC SU TTE AIR SAF SAN AI EL BNP OR".split()
            )
        assert [x.split()[0] for x in row["triggers"]] == winners.index.tolist()
        assert row["execution"] == str(frame.loc[str(year + 1)].index[0].date())
        assert sorted(row["weights"])[-10:] == [1 / 10] * 10
        assert sum(row["weights"]) == pytest.approx(1)
    assert report["cash"] == pytest.approx(0, abs=1e-8)
    assert report["reference"] == pytest.approx(
        100 * frame[cac40.INDEX].to_numpy()[1:] / frame[cac40.INDEX].iloc[1]
    )
    frame.loc["2026", "AC"] *= 10
    assert cac40.run(frame, req)["reviews"] == report["reviews"]


@pytest.mark.parametrize("strategy", ["lari", "cac40", "sp500-rotation"])
def test_shared_single_and_multiple(client, strategy, monkeypatch):
    from test_lari import frame

    monkeypatch.setattr(lari, "history", frame)
    http, _ = client
    payload = dict(strategy=strategy, seed=5, years=1, whole_shares=False)
    endpoint = "/api/portfolio/basket-simulation"
    one = http.post(endpoint, json=payload)
    assert one.status_code == 200, one.text
    result = one.json()["comparison"]
    response = http.post(endpoint + "/batch", json={**payload, "count": 2})
    first, last = map(json.loads, response.text.splitlines())
    assert first["metrics"]["total_return"]["strategy_mean"] == pytest.approx(
        result["metrics"]["strategy"]["total_return"]
    )
    assert last["status"] == "complete"
    assert np.isfinite(last["metrics"]["annual_turnover"]["strategy_mean"])
