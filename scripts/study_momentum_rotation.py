"""Compare the fixed rotation rule on a private copy of the local database."""

import hashlib
import json
import sqlite3
import tempfile
from datetime import date
from pathlib import Path
from unittest.mock import patch

from audit_validation import UNIVERSES
from study_quantitative_strategies import PERIODS

from investor import db
from investor.portfolio.validation import ValidationRequest, portfolio_validation

METRICS = ("cagr", "max_drawdown", "sharpe", "annual_turnover", "cost_eur")
PROTOCOL = {
    "asset_ids": UNIVERSES["actions_11"],
    "periods_requested": PERIODS,
    "fee_rates": [0.005, 0.01],
    "initial_capital": 10000,
    "whole_shares": True,
    "selection": "Top third rounded up, adjusted EUR returns from month -12 to -1.",
    "controls": ["Same eligible stocks, equal weights", "Current mean reversion"],
    "criterion": (
        "Improvement over equal weighting means higher net CAGR, at least equal "
        "Sharpe and no deeper drawdown in both middle and recent windows at both fee levels."
    ),
}


def summary(result, key):
    if result["status"] != "ready":
        return result
    return {
        "start": result["start"],
        "end": result["end"],
        **{metric: result["metrics"][key][metric] for metric in METRICS},
    }


def main():
    output = db.DATA_DIR / "backtests" / "momentum-rotation.json"
    source = (db.DATA_DIR / "investor.sqlite3").resolve()
    report = {"protocol": PROTOCOL, "cases": []}
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(report, indent=2) + "\n")
    with tempfile.TemporaryDirectory() as folder:
        snapshot = Path(folder) / "investor.sqlite3"
        with (
            sqlite3.connect(f"{source.as_uri()}?mode=ro", uri=True) as original,
            sqlite3.connect(snapshot) as copy,
        ):
            original.backup(copy)
        report["snapshot_sha256"] = hashlib.sha256(snapshot.read_bytes()).hexdigest()
        with patch.object(db, "DATA_DIR", Path(folder)):
            for name, (start, end) in PERIODS.items():
                for fee in PROTOCOL["fee_rates"]:
                    arguments = {
                        "asset_ids": PROTOCOL["asset_ids"],
                        "start_date": date.fromisoformat(start),
                        "end_date": date.fromisoformat(end),
                        "fee_rate": fee,
                        "initial_capital": PROTOCOL["initial_capital"],
                        "whole_shares": PROTOCOL["whole_shares"],
                    }
                    rotation = portfolio_validation(
                        ValidationRequest(mode="momentum_rotation", **arguments)
                    )
                    reversion = portfolio_validation(
                        ValidationRequest(
                            mode="mean_reversion",
                            reversion_entry_z=2,
                            reversion_exit_z=2,
                            reversion_exit_mode="trailing_z",
                            reversion_trailing_gap=1,
                            reversion_funding_min_z=0.3,
                            **arguments,
                        )
                    )
                    report["cases"].append(
                        {
                            "period": name,
                            "fee_rate": fee,
                            "rotation": summary(rotation, "strategy"),
                            "equal": summary(rotation, "equal"),
                            "reversion": summary(reversion, "strategy"),
                        }
                    )
    output.write_text(json.dumps(report, indent=2, allow_nan=False) + "\n")
    print(output)


if __name__ == "__main__":
    main()
