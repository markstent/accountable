from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import Connection, delete, func, insert, select, update

from app import rules
from app.deps import get_conn, require
from app.listing import ListParams, list_page, list_params
from app.routers.activities import timeline
from app.schemas import (
    OrganizationImpact,
    OrganizationIn,
    OrganizationOut,
    OrganizationPatch,
    Page,
    Timeline,
)
from app.tables import activities, contacts, deals, organizations

router = APIRouter(prefix="/organizations", tags=["organizations"])

contact_count = (
    select(func.count()).where(contacts.c.organization_id == organizations.c.id).scalar_subquery()
)
open_deal_count = (
    select(func.count())
    .where(deals.c.organization_id == organizations.c.id, deals.c.stage.in_(rules.OPEN_STAGES))
    .scalar_subquery()
)

SORTS = {
    "name": organizations.c.name,
    "industry": organizations.c.industry,
    "website": organizations.c.website,
    "contacts": contact_count,
    "open_deals": open_deal_count,
}


def org_select():
    return select(
        organizations,
        contact_count.label("contact_count"),
        open_deal_count.label("open_deal_count"),
    ).select_from(organizations)


def get_org(conn: Connection, id_: int) -> dict:
    row = conn.execute(org_select().where(organizations.c.id == id_)).mappings().first()
    if row is None:
        raise HTTPException(404, "Organization not found")
    return dict(row)


@router.get("", response_model=Page[OrganizationOut])
def list_organizations(params: ListParams = Depends(list_params), conn: Connection = Depends(get_conn, scope="function")):
    search = [organizations.c.name, organizations.c.industry, organizations.c.website]
    rows, total = list_page(conn, org_select(), organizations.c.id, params, search, SORTS, "name")
    return {"items": rows, "total": total, "page": params.page, "page_size": params.page_size}


@router.post("", response_model=OrganizationOut, status_code=201)
def create_organization(body: OrganizationIn, conn: Connection = Depends(get_conn, scope="function")):
    now = rules.now()
    id_ = conn.execute(
        insert(organizations).values(**body.model_dump(), created_at=now, updated_at=now)
    ).inserted_primary_key[0]
    return get_org(conn, id_)


@router.get("/{id}", response_model=OrganizationOut)
def read_organization(id: int, conn: Connection = Depends(get_conn, scope="function")):
    return get_org(conn, id)


@router.patch("/{id}", response_model=OrganizationOut)
def update_organization(id: int, body: OrganizationPatch, conn: Connection = Depends(get_conn, scope="function")):
    require(conn, organizations, id, "Organization")
    values = body.model_dump(exclude_unset=True)
    conn.execute(update(organizations).where(organizations.c.id == id).values(**values, updated_at=rules.now()))
    return get_org(conn, id)


@router.delete("/{id}", status_code=204)
def delete_organization(id: int, conn: Connection = Depends(get_conn, scope="function")):
    require(conn, organizations, id, "Organization")
    conn.execute(delete(organizations).where(organizations.c.id == id))


@router.get("/{id}/delete-impact", response_model=OrganizationImpact)
def organization_impact(id: int, conn: Connection = Depends(get_conn, scope="function")):
    org = get_org(conn, id)
    n_deals = conn.execute(
        select(func.count()).where(deals.c.organization_id == id)
    ).scalar_one()
    return {"contacts": org["contact_count"], "deals": n_deals}


@router.get("/{id}/timeline", response_model=Timeline)
def organization_timeline(
    id: int,
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    conn: Connection = Depends(get_conn, scope="function"),
):
    require(conn, organizations, id, "Organization")
    cond = activities.c.contact_id.in_(
        select(contacts.c.id).where(contacts.c.organization_id == id)
    ) | activities.c.deal_id.in_(select(deals.c.id).where(deals.c.organization_id == id))
    return timeline(conn, cond, offset, limit)
