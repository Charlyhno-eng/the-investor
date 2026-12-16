"""Cache keys that change on any commit, database replacement or reconnect."""

import sqlite3
from threading import Lock

from investor import db


class DataVersion:
    def __init__(self):
        self.lock = Lock()
        self.reader = None
        self.identity = None

    def close(self):
        with self.lock:
            if self.reader is not None:
                self.reader.close()
                self.reader = None

    def current(self):
        with self.lock:
            path = db.DATA_DIR / "investor.sqlite3"
            if not path.exists():
                with db.connect():
                    pass
            stat = path.stat()
            identity = (path, stat.st_dev, stat.st_ino)
            if self.reader is None or self.identity != identity:
                if self.reader is not None:
                    self.reader.close()
                self.reader = sqlite3.connect(path, check_same_thread=False)
                self.identity = identity
                self.session = object()
            # data_version is comparable only on the same connection. Read it
            # before loading so a concurrent commit forces another read.
            version = self.reader.execute("PRAGMA data_version").fetchone()[0]
            return self.session, version


data_version = DataVersion()
