"""Compare annual CAC selections on the offline snapshot."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from investor.portfolio import cac40, lari

if __name__ == "__main__":
    frame = cac40.history()
    print("Ranking N | net 5y 3y 1y 5y-double-fees | DD Sharpe 5y")
    for window in (None, 105, 80, 125):
        for count in (10, 15, 20):
            print(window or "momentum", count, end=" ")
            for years, fee in [(5, 0.005), (3, 0.005), (1, 0.005), (5, 0.01)]:
                req = lari.LariRequest(
                    period=str(years), fee=fee, whole_shares=False, capital=10000
                )
                report = cac40.run(
                    frame,
                    req,
                    count=count,
                    momentum=window is None,
                    window=window or 105,
                )
                metrics = report["strategy"]
                if years == 5 and fee == 0.005:
                    full = metrics
                print(f"{metrics['total_return']:.2%}", end=" ")
            print(f"{full['max_drawdown']:.2%} {full['sharpe']:.3f}")
