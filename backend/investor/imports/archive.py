"""Content-addressed source snapshots for market data imports."""

import gzip
import hashlib
import json
from datetime import UTC, datetime
from pathlib import Path
from tempfile import NamedTemporaryFile


def _write_snapshot(path: Path, payload: bytes) -> None:
    with NamedTemporaryFile(dir=path.parent, delete_on_close=False) as temporary:
        temporary.write(payload)
        temporary.close()
        Path(temporary.name).replace(path)


def archive_source(
    directory: Path, extension: str, payload: bytes, metadata: dict
) -> None:
    directory.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256(payload).hexdigest()
    if extension == "csv":
        path = directory / f"{digest}.csv.gz"
        if not path.exists():
            _write_snapshot(path, gzip.compress(payload, compresslevel=1, mtime=0))
    else:
        path = directory / f"{digest}.{extension}"
        if not path.exists():
            _write_snapshot(path, payload)

    provenance = {**metadata, "downloaded_at": datetime.now(UTC).isoformat()}
    _write_snapshot(
        directory / f"{digest}.json", json.dumps(provenance, default=str).encode()
    )
