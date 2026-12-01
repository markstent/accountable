import itertools
import os
import subprocess
import sys
from datetime import date, datetime, time, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, insert, select, update

from app import config, rules
from app.main import create_app
from app.seed import seed
from app.tables import activities, contacts, deals, organizations

BACKEND = Path(__file__).resolve().parents[1]
TABLES = (organizations, contacts, deals, activities)


def counts(engine):
    with engine.connect() as conn:
        return [conn.execute(select(func.count()).select_from(t)).scalar() for t in TABLES]


def month_key(d: date) -> int:
    return d.year * 12 + d.month


@pytest.fixture(params=[date(2026, 11, 27), date(2027, 1, 3), date(2026, 12, 1)], ids=str)
def seeded(request, engine):
    today = request.param
    with engine.begin() as conn:
        seed(conn, today)
    with engine.connect() as conn:
        yield today, conn


def rows(conn, table):
    return [r._mapping for r in conn.execute(select(table))]


def test_counts_and_variety(seeded):
    _, conn = seeded
    orgs, cons, ds, acts = (rows(conn, t) for t in TABLES)
    assert (len(orgs), len(cons), len(ds)) == (25, 80, 60)
    assert 230 <= len(acts) <= 270
    assert len({o["industry"] for o in orgs}) >= 6
    assert {c["status"] for c in cons} == {"lead", "qualified", "customer"}
    assert {d["stage"] for d in ds} == set(rules.STAGES)
    assert sum(c["organization_id"] is None for c in cons) >= 8
    assert sum(d["organization_id"] is None for d in ds) >= 4
    assert sum(d["contact_id"] is None for d in ds) >= 4
    northwind = next(o["id"] for o in orgs if o["name"] == "Northwind Logistics")
    assert sum(d["organization_id"] == northwind for d in ds) >= 3
    assert all(
        5_000 * 100 <= d["value_cents"] <= 250_000 * 100 and d["value_cents"] % 10_000 == 0
        for d in ds
    )
    contact_org = {c["id"]: c["organization_id"] for c in cons}
    for d in ds:
        if d["organization_id"] and d["contact_id"]:
            assert contact_org[d["contact_id"]] == d["organization_id"]


def test_dates(seeded):
    today, conn = seeded
    ds = rows(conn, deals)
    months = {
        s: {month_key(d["close_date"]) for d in ds if d["stage"] == s} for s in rules.CLOSED_STAGES
    }
    # On the 1st there is no earlier day in this month, so the twelve months are the ones before it.
    last12 = {month_key(today) - k - (today.day == 1) for k in range(12)}
    for s in rules.CLOSED_STAGES:
        assert last12 <= months[s]
    for d in ds:
        if d["stage"] in rules.CLOSED_STAGES:
            assert d["close_date"] <= today
    open_deals = [d for d in ds if d["stage"] in rules.OPEN_STAGES]
    assert sum(rules.is_late(d["stage"], d["close_date"], today) for d in open_deals) >= 4
    assert (
        sum(
            d["close_date"] is not None and today <= d["close_date"] <= today + timedelta(days=92)
            for d in open_deals
        )
        >= 20
    )
    assert sum(d["close_date"] is None for d in open_deals) >= 2
    assert sum(d["probability"] != rules.USUAL_PROBABILITY[d["stage"]] for d in open_deals) == 3


def test_follow_ups(seeded):
    today, conn = seeded
    acts = rows(conn, activities)
    pending = [a["follow_up_date"] for a in acts if a["follow_up_date"] and not a["done"]]
    assert sum(f < today for f in pending) >= 5
    assert sum(today - timedelta(days=14) <= f for f in pending if f < today) >= 5
    upcoming = [f for f in pending if today <= f <= today + timedelta(days=7)]
    assert len(upcoming) >= 6
    assert today in upcoming and today + timedelta(days=1) in upcoming
    assert any(a["done"] and a["follow_up_date"] < today for a in acts if a["follow_up_date"])
    assert all(a["occurred_at"] < datetime.combine(today, time()) for a in acts)
    assert all(8 <= a["occurred_at"].hour <= 17 for a in acts)


def test_stage_history(seeded):
    _, conn = seeded
    changes: dict[int, list] = {}
    for a in sorted(rows(conn, activities), key=lambda a: a["occurred_at"]):
        if a["type"] == "stage_change":
            assert a["description"] is None and a["contact_id"] is None
            changes.setdefault(a["deal_id"], []).append(a)
    for d in rows(conn, deals):
        hist = changes.get(d["id"], [])
        if d["stage"] == "new":
            assert not hist
            continue
        assert hist[0]["from_stage"] == "new"
        assert hist[-1]["to_stage"] == d["stage"]
        assert all(a["to_stage"] == b["from_stage"] for a, b in itertools.pairwise(hist))
        assert hist[0]["occurred_at"] > d["created_at"]


def test_positions_are_strict_per_column(seeded):
    _, conn = seeded
    for stage in rules.STAGES:
        pos = [d["position"] for d in rows(conn, deals) if d["stage"] == stage]
        assert len(set(pos)) == len(pos)


def test_lifespan_seeds_new_db_once(fixed_today):
    fixed_today(date(2026, 11, 27))
    app = create_app()
    with TestClient(app):
        first = counts(app.state.engine)
    assert first[:3] == [25, 80, 60]
    app = create_app()
    with TestClient(app):
        assert counts(app.state.engine) == first


def seed_cmd(*args, answer=""):
    env = {**os.environ, "ACCOUNTABLE_DB": str(config.db_path())}
    return subprocess.run(
        [sys.executable, "-m", "app.seed", *args],
        check=False,
        input=answer,
        env=env,
        cwd=BACKEND,
        capture_output=True,
        text=True,
    )


def test_command_without_yes_changes_nothing(engine):
    with engine.begin() as conn:
        seed(conn)
        conn.execute(update(organizations).where(organizations.c.id == 1).values(name="Changed"))
    r = seed_cmd(answer="no\n")
    assert r.returncode == 1
    assert "Nothing changed." in r.stdout
    with engine.connect() as conn:
        assert (
            conn.execute(select(organizations.c.name).where(organizations.c.id == 1)).scalar()
            == "Changed"
        )


def test_command_with_yes_resets(engine):
    with engine.begin() as conn:
        seed(conn)
        conn.execute(
            insert(organizations).values(
                name="Extra", created_at=datetime.now(), updated_at=datetime.now()
            )
        )
    before = counts(engine)
    r = seed_cmd("--yes")
    assert r.returncode == 0, r.stderr
    assert "reset to the sample data" in r.stdout
    assert counts(engine)[0] == 25 and before[0] == 26
    assert counts(engine)[1:3] == [80, 60]
    with engine.connect() as conn:
        assert (
            conn.execute(select(organizations.c.id).where(organizations.c.name == "Extra")).first()
            is None
        )


def test_closed_deals_close_on_the_day_they_entered_won_or_lost(seeded):
    _, conn = seeded
    last = {}
    for a in sorted(rows(conn, activities), key=lambda a: a["occurred_at"]):
        if a["type"] == "stage_change":
            last[a["deal_id"]] = (a["to_stage"], a["occurred_at"].date())
    for d in rows(conn, deals):
        if d["stage"] in rules.CLOSED_STAGES:
            assert last[d["id"]] == (d["stage"], d["close_date"]), d["name"]
