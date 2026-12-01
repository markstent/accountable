from datetime import date, datetime, time

import pytest
from fastapi.testclient import TestClient

from app import rules
from app.config import DEFAULT_DB, db_path
from app.db import make_engine, migrate
from app.main import create_app


@pytest.fixture(autouse=True)
def test_db(tmp_path, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "test.db"))
    assert db_path() != DEFAULT_DB


@pytest.fixture
def client():
    with TestClient(create_app(seed_if_new=False)) as c:
        yield c


@pytest.fixture
def engine():
    eng = make_engine(db_path())
    migrate(eng)
    yield eng
    eng.dispose()


@pytest.fixture
def fixed_today(monkeypatch):
    def set_today(d: date) -> None:
        monkeypatch.setattr(rules, "today", lambda: d)
        monkeypatch.setattr(rules, "now", lambda: datetime.combine(d, time(12, 0)))

    return set_today


class Api:
    """Creates records through the API, so tests start the way a user would."""

    def __init__(self, client: TestClient):
        self.c = client

    def create(self, path: str, **body) -> dict:
        r = self.c.post(path, json=body)
        assert r.status_code == 201, r.text
        return r.json()

    def org(self, name: str = "Acme", **kw) -> dict:
        return self.create("/api/organizations", name=name, **kw)

    def contact(self, name: str = "Jo", **kw) -> dict:
        return self.create("/api/contacts", name=name, **kw)

    def deal(self, name: str = "Deal", **kw) -> dict:
        return self.create("/api/deals", name=name, **kw)

    def activity(
        self, kind: str, parent_id: int, description: str = "Hello", type: str = "note", **kw
    ) -> dict:
        return self.create(
            f"/api/{kind}/{parent_id}/activities", type=type, description=description, **kw
        )

    def names(self, path: str) -> list[str]:
        r = self.c.get(path)
        assert r.status_code == 200, r.text
        return [i["name"] for i in r.json()["items"]]


@pytest.fixture
def api(client):
    return Api(client)
