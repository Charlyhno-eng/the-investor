"""One serialized catalogue, invalidated by commits from any SQLite writer."""

import gzip
import hashlib
from threading import Lock

from fastapi.responses import JSONResponse, Response

from investor.data_version import data_version
from investor.responses import accepts_gzip


class CatalogueCache:
    def __init__(self):
        self.lock = Lock()
        self.version = None
        self.body = b""
        self.compressed = None
        self.etag = ""

    def response(self, load, validator=None, accept_encoding=""):
        with self.lock:
            version = data_version.current()
            if version != self.version:
                self.body = JSONResponse(load()).body
                self.compressed = None
                # Both encodings represent the same JSON.
                self.etag = 'W/"' + hashlib.sha256(self.body).hexdigest() + '"'
                self.version = version
            headers = {
                "ETag": self.etag,
                "Cache-Control": "private, no-cache",
                "Vary": "Accept-Encoding",
            }
            if validator == self.etag:
                return Response(status_code=304, headers=headers)
            # Compress once per revision, only on demand.
            if len(self.body) >= 1024 and accepts_gzip(accept_encoding):
                if self.compressed is None:
                    self.compressed = gzip.compress(self.body, compresslevel=1, mtime=0)
                headers["Content-Encoding"] = "gzip"
                return Response(
                    self.compressed, media_type="application/json", headers=headers
                )
            return Response(self.body, media_type="application/json", headers=headers)


catalogue = CatalogueCache()
