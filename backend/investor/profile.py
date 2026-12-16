"""One private profile per local installation."""

import json
import sqlite3
from contextlib import closing, contextmanager

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, Field

from investor import db as database

router = APIRouter(prefix="/api/profile")


@contextmanager
def connect():
    database.DATA_DIR.mkdir(parents=True, exist_ok=True)
    path = database.DATA_DIR / "profile.sqlite3"
    with closing(sqlite3.connect(path)) as db, db:
        db.row_factory = sqlite3.Row
        db.execute("""
            CREATE TABLE IF NOT EXISTS personal_profile (
                id INTEGER PRIMARY KEY CHECK(id=1),
                revision INTEGER NOT NULL,
                payload TEXT NOT NULL)
        """)
        yield db


class Profile(BaseModel):
    revision: int = Field(ge=0)
    values: dict[str, str]


@router.get("")
def read_profile(response: Response) -> Profile:
    response.headers["Cache-Control"] = "no-store"
    with connect() as db:
        row = db.execute("SELECT revision, payload FROM personal_profile").fetchone()
    if row is None:
        return Profile(revision=0, values={})
    return Profile(revision=row["revision"], values=json.loads(row["payload"]))


@router.put("")
def save_profile(profile: Profile):
    with connect() as db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute("SELECT revision FROM personal_profile").fetchone()
        if profile.revision != (row["revision"] if row else 0):
            raise HTTPException(409, "Profil modifié dans une autre fenêtre.")
        db.execute(
            "INSERT OR REPLACE INTO personal_profile(id,revision,payload) VALUES(1,?,?)",
            (profile.revision + 1, json.dumps(profile.values, ensure_ascii=False)),
        )
    return {"revision": profile.revision + 1}
