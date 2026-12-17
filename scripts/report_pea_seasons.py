"""Generate a standalone French comparison with no market data downloads."""

import json
from pathlib import Path

from study_pea_seasons import ROOT


def read(name):
    return json.loads((ROOT / (name + ".json")).read_text())


def main():
    first = read("results")
    second = read("audit")
    third = read("hedge")
    tables = []
    for i, trial in enumerate(first["trials"].values()):
        table = dict(trial)
        for group in [second["tests"][i], third["trials"][i]]:
            table.update({k: v for k, v in group.items() if k != "nasdaq"})
        tables.append(table)
    payload = dict(
        pea=tables, other=list(first["outside"].values()), stress=read("stress")
    )
    template = Path("scripts/pea_seasons.html").read_text()
    Path("docs/pea-seasons.html").write_text(
        template.replace(
            "/*DATA*/", json.dumps(payload, ensure_ascii=False, allow_nan=False)
        )
    )


if __name__ == "__main__":
    main()
