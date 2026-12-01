from datetime import date, datetime

import pytest
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import insert, inspect, select, text
from sqlalchemy.exc import IntegrityError

from app.tables import activities, contacts, deals, metadata, organizations

NOW = datetime(2026, 1, 1, 9, 0)
STAMPS = {"created_at": NOW, "updated_at": NOW}


def org(conn, name="Acme"):
    return conn.execute(insert(organizations).values(name=name, **STAMPS)).inserted_primary_key[0]


def contact(conn, org_id=None):
    return conn.execute(
        insert(contacts).values(name="Ann", organization_id=org_id, **STAMPS)
    ).inserted_primary_key[0]


def deal(conn, **kw):
    values = dict(name="D", stage="new", value_cents=0, probability=10, position=1.0, **STAMPS) | kw
    return conn.execute(insert(deals).values(**values)).inserted_primary_key[0]


def activity(conn, **kw):
    values = dict(type="note", description="x", occurred_at=NOW, **STAMPS) | kw
    return conn.execute(insert(activities).values(**values))


def test_tables_and_indexes(engine):
    insp = inspect(engine)
    assert set(insp.get_table_names()) - {"alembic_version"} == {
        "organizations",
        "contacts",
        "deals",
        "activities",
    }
    expected = {
        "organizations": {("name",)},
        "contacts": {("name",), ("organization_id",), ("status",)},
        "deals": {
            ("name",),
            ("organization_id",),
            ("contact_id",),
            ("stage", "position"),
            ("close_date",),
        },
        "activities": {("contact_id",), ("deal_id",), ("occurred_at",), ("done", "follow_up_date")},
    }
    for table, cols in expected.items():
        assert {tuple(i["column_names"]) for i in insp.get_indexes(table)} == cols
    assert len(insp.get_check_constraints("activities")) == 4
    assert len(insp.get_check_constraints("deals")) == 4


def test_schema_matches_metadata(engine):
    with engine.connect() as conn:
        ctx = MigrationContext.configure(conn, opts={"compare_type": True, "render_as_batch": True})
        assert compare_metadata(ctx, metadata) == []


def test_pragmas(engine):
    with engine.connect() as conn:
        assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1
        assert conn.execute(text("PRAGMA journal_mode")).scalar() == "wal"


BAD = {
    "empty name": lambda c: org(c, "   "),
    "bad status": lambda c: c.execute(insert(contacts).values(name="A", status="vip", **STAMPS)),
    "bad stage": lambda c: deal(c, stage="maybe"),
    "negative value": lambda c: deal(c, value_cents=-1),
    "probability 101": lambda c: deal(c, probability=101),
    "both parents": lambda c: activity(c, contact_id=contact(c), deal_id=deal(c)),
    "no parent": lambda c: activity(c),
    "note without description": lambda c: activity(c, contact_id=contact(c), description=None),
    "blank description": lambda c: activity(c, contact_id=contact(c), description="  "),
    "stage change without stages": lambda c: activity(
        c, deal_id=deal(c), type="stage_change", description=None
    ),
    "note with stages": lambda c: activity(c, deal_id=deal(c), from_stage="new", to_stage="won"),
}


@pytest.mark.parametrize("case", BAD)
def test_checks_reject(engine, case):
    with pytest.raises(IntegrityError), engine.begin() as conn:
        BAD[case](conn)


def test_stage_change_without_description_is_fine(engine):
    with engine.begin() as conn:
        activity(
            conn,
            deal_id=deal(conn),
            type="stage_change",
            description=None,
            from_stage="new",
            to_stage="won",
        )


def test_delete_org_unlinks(engine):
    with engine.begin() as conn:
        o = org(conn)
        c = contact(conn, o)
        d = deal(conn, organization_id=o)
        conn.execute(organizations.delete())
        assert conn.execute(select(contacts.c.organization_id)).scalar() is None
        assert conn.execute(select(deals.c.organization_id)).scalar() is None
        assert conn.execute(select(deals.c.id)).scalar() == d and c


def test_delete_contact_unlinks_deal_and_cascades(engine):
    with engine.begin() as conn:
        c = contact(conn)
        deal(conn, contact_id=c)
        activity(conn, contact_id=c)
        conn.execute(contacts.delete())
        assert conn.execute(select(deals.c.contact_id)).scalar() is None
        assert conn.execute(select(activities.c.id)).first() is None


def test_delete_deal_cascades(engine):
    with engine.begin() as conn:
        activity(conn, deal_id=deal(conn, close_date=date(2026, 2, 1)))
        conn.execute(deals.delete())
        assert conn.execute(select(activities.c.id)).first() is None
