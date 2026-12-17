"""Rebuild the CAC price snapshot through a completed session, outside SQLite."""

import argparse
import sys
from datetime import date
from pathlib import Path

import httpx
import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from investor.portfolio import cac40


def prices(client, symbol):
    data = (
        client.get(
            f"https://query1.finance.yahoo.com/v8/finance/chart/{symbol}",
            params={"range": "10y", "interval": "1d"},
        )
        .raise_for_status()
        .json()["chart"]["result"][0]
    )
    if data["meta"]["currency"] != "EUR":
        raise ValueError(symbol)
    dates = pd.to_datetime(data["timestamp"], unit="s").normalize()
    return (
        pd.Series(data["indicators"]["quote"][0]["close"], index=dates)
        .groupby(level=0)
        .last()
    )


def build(client, until):
    if until.year - 1 not in cac40.MEMBERS:
        raise ValueError("Ajouter la composition de décembre avant la mise à jour.")
    index = prices(client, cac40.INDEX).dropna().loc["2020-12-31" : str(until)]
    # Only the endpoints of 2021 are used, for the first ranking.
    frame = index.loc[
        (index.index == "2020-12-31") | (index.index >= "2021-12-31")
    ].to_frame(cac40.INDEX)
    for symbol in sorted(set.union(*map(set, cac40.MEMBERS.values()))):
        frame[symbol] = prices(client, "MT.AS" if symbol == "MT" else symbol + ".PA")
    # Earlier Paris quotes are absent. Use the same share in EUR on Xetra.
    alternate = prices(client, "1BR1.DE")
    frame["URW"] = frame.URW.fillna(
        alternate.reindex(frame.index, method="ffill", tolerance=pd.Timedelta("5D"))
    )
    frame.loc["2020-12-31", "STLAP"] = 22.37 / 1.742
    if (
        frame.index[-1].date() != until
        or not np.isfinite(frame.values).all()
        or (frame.values <= 0).any()
    ):
        raise ValueError("Historique incomplet")
    return frame


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("until", type=date.fromisoformat)
    args = parser.parse_args()
    if args.until >= date.today():
        parser.error("Choisir une séance passée.")
    with httpx.Client(headers={"User-Agent": "Mozilla"}, timeout=30) as client:
        frame = build(client, args.until)
    output = Path(cac40.__file__).with_name("cac40.csv.gz")
    temp = output.with_suffix(".tmp")
    frame.to_csv(temp, float_format="%.6f", compression={"method": "gzip", "mtime": 0})
    temp.replace(output)
