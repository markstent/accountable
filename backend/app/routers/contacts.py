from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import Connection, and_, delete, func, insert, select, update

from app import rules
from app.deps import get_conn, require
from app.listing import ListParams, list_page, list_params, search_clause
from app.routers.activities import timeline
from app.schemas import ContactImpact, ContactIn, ContactOut, ContactPage, ContactPatch, Status, Timeline
from app.tables import activities, contacts, deals, organizations
from typing import get_args

router = APIRouter(prefix="/contacts", tags=["contacts"])

CONTACT_FROM = contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
deal_count = select(func.count()).where(deals.c.contact_id == contacts.c.id).scalar_subquery()

SORTS = {
    "name": contacts.c.name,
    "organization": organizations.c.name,
    "job_title": contacts.c.job_title,
    "email": contacts.c.email,
    "phone": contacts.c.phone,
    "status": contacts.c.status,
}
SEARCH = [contacts.c.name, contacts.c.email, contacts.c.phone, contacts.c.job_title, organizations.c.name]


def contact_select():
    return select(
        contacts,
        organizations.c.name.label("organization_name"),
        deal_count.label("deal_count"),
    ).select_from(CONTACT_FROM)


def get_contact(conn: Connection, id_: int) -> dict:
    row = conn.execute(contact_select().where(contacts.c.id == id_)).mappings().first()
    if row is None:
        raise HTTPException(404, "Contact not found")
    return dict(row)


@router.get("", response_model=ContactPage)
def list_contacts(
    status: Status | None = None,
    organization_id: int | None = None,
    params: ListParams = Depends(list_params),
    conn: Connection = Depends(get_conn, scope="function"),
):
    conds = []
    if status:
        conds.append(contacts.c.status == status)
    if organization_id is not None:
        conds.append(contacts.c.organization_id == organization_id)
    extra = and_(*conds) if conds else None
    rows, total = list_page(conn, contact_select(), contacts.c.id, params, SEARCH, SORTS, "name", extra)
    counts_stmt = select(contacts.c.status, func.count()).select_from(CONTACT_FROM).group_by(contacts.c.status)
    cond = search_clause(SEARCH, params.q)
    if cond is not None:
        counts_stmt = counts_stmt.where(cond)
    if organization_id is not None:
        counts_stmt = counts_stmt.where(contacts.c.organization_id == organization_id)
    counts = {s: n for s, n in conn.execute(counts_stmt)}
    status_counts = {s: counts.get(s, 0) for s in get_args(Status)}
    status_counts = {"all": sum(status_counts.values()), **status_counts}
    return {
        "items": rows,
        "total": total,
        "page": params.page,
        "page_size": params.page_size,
        "status_counts": status_counts,
    }


@router.post("", response_model=ContactOut, status_code=201)
def create_contact(body: ContactIn, conn: Connection = Depends(get_conn, scope="function")):
    if body.organization_id is not None:
        require(conn, organizations, body.organization_id, "Organization", 422)
    now = rules.now()
    id_ = conn.execute(
        insert(contacts).values(**body.model_dump(), created_at=now, updated_at=now)
    ).inserted_primary_key[0]
    return get_contact(conn, id_)


@router.get("/{id}", response_model=ContactOut)
def read_contact(id: int, conn: Connection = Depends(get_conn, scope="function")):
    return get_contact(conn, id)


@router.patch("/{id}", response_model=ContactOut)
def update_contact(id: int, body: ContactPatch, conn: Connection = Depends(get_conn, scope="function")):
    require(conn, contacts, id, "Contact")
    values = body.model_dump(exclude_unset=True)
    if values.get("organization_id") is not None:
        require(conn, organizations, values["organization_id"], "Organization", 422)
    conn.execute(update(contacts).where(contacts.c.id == id).values(**values, updated_at=rules.now()))
    return get_contact(conn, id)


@router.delete("/{id}", status_code=204)
def delete_contact(id: int, conn: Connection = Depends(get_conn, scope="function")):
    require(conn, contacts, id, "Contact")
    conn.execute(delete(contacts).where(contacts.c.id == id))


@router.get("/{id}/delete-impact", response_model=ContactImpact)
def contact_impact(id: int, conn: Connection = Depends(get_conn, scope="function")):
    contact = get_contact(conn, id)
    n_activities = conn.execute(
        select(func.count()).where(activities.c.contact_id == id)
    ).scalar_one()
    return {"deals": contact["deal_count"], "activities": n_activities}


@router.get("/{id}/timeline", response_model=Timeline)
def contact_timeline(
    id: int,
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    conn: Connection = Depends(get_conn, scope="function"),
):
    require(conn, contacts, id, "Contact")
    cond = (activities.c.contact_id == id) | activities.c.deal_id.in_(
        select(deals.c.id).where(deals.c.contact_id == id)
    )
    return timeline(conn, cond, offset, limit)
