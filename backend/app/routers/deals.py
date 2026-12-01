from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import Connection, and_, case, delete, func, insert, select, update

from app import rules
from app.deps import get_conn, require
from app.listing import ListParams, list_page, list_params
from app.routers.activities import timeline
from app.schemas import DealImpact, DealIn, DealMove, DealOut, DealPatch, Page, Stage, Timeline
from app.tables import activities, contacts, deals, organizations

router = APIRouter(prefix="/deals", tags=["deals"])

DEAL_FROM = deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id).outerjoin(
    contacts, deals.c.contact_id == contacts.c.id
)

SORTS = {
    "name": deals.c.name,
    "organization": organizations.c.name,
    "contact": contacts.c.name,
    "stage": case(*[(deals.c.stage == s, i) for i, s in enumerate(rules.STAGES)]),
    "value": deals.c.value_cents,
    "probability": deals.c.probability,
    "close_date": deals.c.close_date,
}
SEARCH = [deals.c.name, organizations.c.name, contacts.c.name]


def deal_select():
    return select(
        deals,
        organizations.c.name.label("organization_name"),
        contacts.c.name.label("contact_name"),
    ).select_from(DEAL_FROM)


def expected(value_cents: int, probability: int) -> int:
    return (value_cents * probability + 50) // 100


def deal_item(row) -> dict:
    m = dict(row)
    m["expected_cents"] = expected(m["value_cents"], m["probability"])
    m["is_late"] = rules.is_late(m["stage"], m["close_date"], rules.today())
    return m


def get_deal_row(conn: Connection, id_: int) -> dict:
    row = conn.execute(deal_select().where(deals.c.id == id_)).mappings().first()
    if row is None:
        raise HTTPException(404, "Deal not found")
    return dict(row)


def top_of(conn: Connection, stage: str) -> float:
    low = conn.execute(select(func.min(deals.c.position)).where(deals.c.stage == stage)).scalar_one()
    return rules.top_position(low)


def apply_update(conn: Connection, current: dict, changes: dict, position: float | None = None) -> dict:
    """The one place stage rules are applied, for both PATCH and move."""
    values, moved = rules.apply_stage_change(current, changes)
    now = rules.now()
    if moved:
        conn.execute(
            insert(activities).values(
                type="stage_change",
                deal_id=current["id"],
                from_stage=moved[0],
                to_stage=moved[1],
                occurred_at=now,
                done=False,
                created_at=now,
                updated_at=now,
            )
        )
        if position is None:
            position = top_of(conn, moved[1])
    if position is not None:
        values["position"] = position
    conn.execute(update(deals).where(deals.c.id == current["id"]).values(**values, updated_at=now))
    return deal_item(get_deal_row(conn, current["id"]))


def check_links(conn: Connection, values: dict) -> None:
    if values.get("organization_id") is not None:
        require(conn, organizations, values["organization_id"], "Organization", 422)
    if values.get("contact_id") is not None:
        require(conn, contacts, values["contact_id"], "Contact", 422)


@router.get("", response_model=Page[DealOut])
def list_deals(
    organization_id: int | None = None,
    contact_id: int | None = None,
    stage: Stage | None = None,
    params: ListParams = Depends(list_params),
    conn: Connection = Depends(get_conn, scope="function"),
):
    conds = []
    if organization_id is not None:
        conds.append(deals.c.organization_id == organization_id)
    if contact_id is not None:
        conds.append(deals.c.contact_id == contact_id)
    if stage:
        conds.append(deals.c.stage == stage)
    extra = and_(*conds) if conds else None
    rows, total = list_page(conn, deal_select(), deals.c.id, params, SEARCH, SORTS, "close_date", extra)
    return {
        "items": [deal_item(r) for r in rows],
        "total": total,
        "page": params.page,
        "page_size": params.page_size,
    }


@router.post("", response_model=DealOut, status_code=201)
def create_deal(body: DealIn, conn: Connection = Depends(get_conn, scope="function")):
    values = body.model_dump()
    check_links(conn, values)
    if values["probability"] is None:
        values["probability"] = rules.USUAL_PROBABILITY[body.stage]
    if values["close_date"] is None and body.stage in rules.CLOSED_STAGES:
        values["close_date"] = rules.today()
    now = rules.now()
    id_ = conn.execute(
        insert(deals).values(**values, position=top_of(conn, body.stage), created_at=now, updated_at=now)
    ).inserted_primary_key[0]
    return deal_item(get_deal_row(conn, id_))


@router.get("/{id}", response_model=DealOut)
def read_deal(id: int, conn: Connection = Depends(get_conn, scope="function")):
    return deal_item(get_deal_row(conn, id))


@router.patch("/{id}", response_model=DealOut)
def update_deal(id: int, body: DealPatch, conn: Connection = Depends(get_conn, scope="function")):
    current = get_deal_row(conn, id)
    changes = body.model_dump(exclude_unset=True)
    check_links(conn, changes)
    return apply_update(conn, current, changes)


@router.delete("/{id}", status_code=204)
def delete_deal(id: int, conn: Connection = Depends(get_conn, scope="function")):
    require(conn, deals, id, "Deal")
    conn.execute(delete(deals).where(deals.c.id == id))


@router.get("/{id}/delete-impact", response_model=DealImpact)
def deal_impact(id: int, conn: Connection = Depends(get_conn, scope="function")):
    require(conn, deals, id, "Deal")
    n = conn.execute(select(func.count()).where(activities.c.deal_id == id)).scalar_one()
    return {"activities": n}


@router.post("/{id}/move", response_model=DealOut)
def move_deal(id: int, body: DealMove, conn: Connection = Depends(get_conn, scope="function")):
    current = get_deal_row(conn, id)

    def neighbour(nid: int | None) -> dict | None:
        if nid is None:
            return None
        row = conn.execute(select(deals.c.id, deals.c.stage, deals.c.position).where(deals.c.id == nid)).mappings().first()
        if row is None or nid == id or row["stage"] != body.stage:
            raise HTTPException(422, f"Neighbour {nid} must be another deal in the {body.stage} column")
        return dict(row)

    above, below = neighbour(body.above_id), neighbour(body.below_id)
    pos_above = above["position"] if above else None
    pos_below = below["position"] if below else None
    if rules.too_close(pos_above, pos_below):
        rows = conn.execute(
            select(deals.c.id)
            .where(deals.c.stage == body.stage, deals.c.id != id)
            .order_by(deals.c.position, deals.c.id)
        ).scalars()
        new_positions = rules.renumber(list(rows))
        for deal_id, pos in new_positions.items():
            conn.execute(update(deals).where(deals.c.id == deal_id).values(position=pos))
        pos_above = new_positions[body.above_id]
        pos_below = new_positions[body.below_id]
    return apply_update(
        conn, current, {"stage": body.stage}, rules.position_between(pos_above, pos_below)
    )


@router.get("/{id}/timeline", response_model=Timeline)
def deal_timeline(
    id: int,
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    conn: Connection = Depends(get_conn, scope="function"),
):
    require(conn, deals, id, "Deal")
    return timeline(conn, activities.c.deal_id == id, offset, limit)
