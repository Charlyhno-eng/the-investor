import pytest

from investor.portfolio import lari
from investor.portfolio import sp500_rotation as rotation


def test_six_variants():
    source = rotation.history()
    frame, rows = source
    for momentum in (False, True):
        for count in (10, 20, 30):
            result = rotation.run(
                source,
                lari.LariRequest(whole_shares=False),
                count=count,
                momentum=momentum,
            )
            assert len(result["reviews"]) == 5
            for review in result["reviews"]:
                year = review["year"]
                symbols = [s.split()[0] for s in review["triggers"]]
                sectors = (
                    rows[rows.year == year].set_index("symbol").loc[symbols].sector
                )
                assert sectors.value_counts().max() <= count // 5
                assert len(set(symbols)) == count
                assert review["execution"] == str(
                    frame.loc[str(year + 1)].index[0].date()
                )
                assert sum(review["weights"]) == pytest.approx(1)


def test_native_top20(client):
    http, _ = client
    response = http.post("/api/portfolio/sp500-rotation", json={"whole_shares": False})
    assert response.status_code == 200
    report = response.json()
    assert report["strategy"]["total_return"] == pytest.approx(1.025, abs=0.0001)
    assert report["benchmark"]["total_return"] == pytest.approx(0.5401, abs=0.0001)
    assert report["reviews"][-1]["triggers"][0].startswith("WDC ")
