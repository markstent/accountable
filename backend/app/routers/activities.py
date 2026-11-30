from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import ColumnElement, Connection, delete, func, insert, select, update

from app import rules
from app.deps import get_conn, require
from app.schemas import ActivityIn, ActivityOut, ActivityPatch, Timeline
from app.tables import activities, contacts, deals

router = APIRouter(tags=["activities"])

ACTIVITY_FROM = activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
    deals, activities.c.deal_id == deals.c.id
)


def activity_select():
    return select(
        activities,
        contacts.c.name.label("contact_name"),
        deals.c.name.label("deal_name"),
    ).select_from(ACTIVITY_FROM)


def activity_item(row) -> dict:
    m = dict(row)
    m["is_overdue"] = bool(m["follow_up_date"] and not m["done"] and m["follow_up_date"] < rules.today())
    return m


def get_activity(conn: Connection, id_: int) -> dict:
    row = conn.execute(activity_select().where(activities.c.id == id_)).mappings().first()
    if row is None:
        raise HTTPException(404, "Activity not found")
    return activity_item(row)


def timeline(conn: Connection, cond: ColumnElement, offset: int, limit: int) -> dict:
    total = conn.execute(select(func.count()).select_from(activities).where(cond)).scalar_one()
    rows = conn.execute(
        activity_select()
        .where(cond)
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
        .limit(limit)
        .offset(offset)
    ).mappings()
    items = [activity_item(r) for r in rows]
    return {"items": items, "total": total, "has_more": offset + len(items) < total}


def _log(conn: Connection, body: ActivityIn, parent: dict) -> dict:
    now = rules.now()
    values = body.model_dump()
    values["occurred_at"] = values["occurred_at"] or now
    id_ = conn.execute(
        insert(activities).values(**values, **parent, created_at=now, updated_at=now)
    ).inserted_primary_key[0]
    return get_activity(conn, id_)


@router.post("/contacts/{id}/activities", response_model=ActivityOut, status_code=201)
def log_contact_activity(id: int, body: ActivityIn, conn: Connection = Depends(get_conn, scope="function")):
    require(conn, contacts, id, "Contact")
    return _log(conn, body, {"contact_id": id})


@router.post("/deals/{id}/activities", response_model=ActivityOut, status_code=201)
def log_deal_activity(id: int, body: ActivityIn, conn: Connection = Depends(get_conn, scope="function")):
    require(conn, deals, id, "Deal")
    return _log(conn, body, {"deal_id": id})


def _editable(conn: Connection, id: int) -> None:
    current = get_activity(conn, id)
    if current["type"] == "stage_change":
        raise HTTPException(400, "Stage changes can't be edited or deleted on their own")


@router.patch("/activities/{id}", response_model=ActivityOut)
def edit_activity(id: int, body: ActivityPatch, conn: Connection = Depends(get_conn, scope="function")):
    _editable(conn, id)
    values = body.model_dump(exclude_unset=True)
    conn.execute(update(activities).where(activities.c.id == id).values(**values, updated_at=rules.now()))
    return get_activity(conn, id)


@router.delete("/activities/{id}", status_code=204)
def delete_activity(id: int, conn: Connection = Depends(get_conn, scope="function")):
    _editable(conn, id)
    conn.execute(delete(activities).where(activities.c.id == id))
