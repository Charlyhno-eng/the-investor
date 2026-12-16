"""Non-streaming JSON responses for time series."""

import gzip
from typing import Any

from fastapi import Request
from fastapi.responses import Response
from pydantic import TypeAdapter

_series = TypeAdapter(Any)


def accepts_gzip(encoding: str) -> bool:
    # Browser requests list bare tokens. Never override an explicit gzip;q=0.
    return any(token.strip().lower() == "gzip" for token in encoding.split(","))


def series_response(data, request: Request) -> Response:
    body = _series.dump_json(data)
    headers = {"Vary": "Accept-Encoding"}
    if len(body) >= 4096 and accepts_gzip(request.headers.get("accept-encoding", "")):
        body = gzip.compress(body, compresslevel=1, mtime=0)
        headers["Content-Encoding"] = "gzip"
    return Response(body, media_type="application/json", headers=headers)
