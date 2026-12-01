from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import case, select

from app.deps import Conn
from app.listing import search_clause
from app.schemas import ContactLookup, OrgLookup
from app.tables import contacts, organizations

router = APIRouter(prefix="/lookups", tags=["lookups"])


@router.get("/organizations", response_model=list[OrgLookup])
def lookup_organizations(
    conn: Conn,
    q: str = "",
    limit: Annotated[int, Query(ge=1, le=200)] = 20,
):
    stmt = select(organizations.c.id, organizations.c.name)
    cond = search_clause([organizations.c.name], q)
    if cond is not None:
        stmt = stmt.where(cond)
    return list(
        conn.execute(
            stmt.order_by(organizations.c.name, organizations.c.id).limit(limit)
        ).mappings()
    )


@router.get("/contacts", response_model=list[ContactLookup])
def lookup_contacts(
    conn: Conn,
    q: str = "",
    organization_id: int | None = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 20,
):
    stmt = select(
        contacts.c.id,
        contacts.c.name,
        contacts.c.organization_id,
        organizations.c.name.label("organization_name"),
    ).select_from(
        contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
    )
    cond = search_clause([contacts.c.name], q)
    if cond is not None:
        stmt = stmt.where(cond)
    order = [contacts.c.name, contacts.c.id]
    if organization_id is not None:
        order.insert(0, case((contacts.c.organization_id == organization_id, 0), else_=1))
    return list(conn.execute(stmt.order_by(*order).limit(limit)).mappings())


@router.get("/industries", response_model=list[str])
def lookup_industries(conn: Conn):
    stmt = (
        select(organizations.c.industry)
        .where(organizations.c.industry.is_not(None))
        .distinct()
        .order_by(organizations.c.industry)
    )
    return list(conn.execute(stmt).scalars())
