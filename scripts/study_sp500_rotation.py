"""Compare annual S&P 500 selections on the offline snapshot."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from investor.portfolio import lari, sp500_rotation

if __name__ == "__main__":
    frame = sp500_rotation.history()
    print("Ranking N | net 5y 3y 1y 5y-double-fees | DD Sharpe 5y")
    for field in ("index", "weight", "momentum"):
        for count in (10, 20, 30):
            if field == "index" and count != 10:
                continue
            print(field, count, end=" ")
            for years, fee in [(5, 0.005), (3, 0.005), (1, 0.005), (5, 0.01)]:
                req = lari.LariRequest(
                    period=str(years), fee=fee, whole_shares=False, capital=10000
                )
                report = sp500_rotation.run(
                    frame,
                    req,
                    count=count,
                    momentum=field == "momentum",
                )
                metrics = report["benchmark" if field == "index" else "strategy"]
                if years == 5 and fee == 0.005:
                    full = metrics
                print(f"{metrics['total_return']:.2%}", end=" ")
            print(f"{full['max_drawdown']:.2%} {full['sharpe']:.3f}")
