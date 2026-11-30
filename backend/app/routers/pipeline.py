from datetime import timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import Connection, and_, func, or_, select

from app import rules
from app.deps import get_conn
from app.routers.deals import deal_item, deal_select
from app.schemas import Pipeline
from app.tables import deals

router = APIRouter(tags=["pipeline"])


@router.get("/pipeline", response_model=Pipeline)
def pipeline(conn: Connection = Depends(get_conn, scope="function")):
    cutoff = rules.today() - timedelta(days=90)
    shown = or_(
        deals.c.stage.in_(rules.OPEN_STAGES),
        and_(deals.c.stage.in_(rules.CLOSED_STAGES), deals.c.close_date >= cutoff),
    )
    cards = conn.execute(deal_select().where(shown).order_by(deals.c.position, deals.c.id)).mappings()
    by_stage: dict[str, list] = {s: [] for s in rules.STAGES}
    for row in cards:
        by_stage[row["stage"]].append(deal_item(row))
    sums = {
        r["stage"]: r
        for r in conn.execute(
            select(
                deals.c.stage,
                func.count().label("n"),
                func.coalesce(func.sum(deals.c.value_cents), 0).label("total"),
                func.coalesce(func.sum(deals.c.value_cents * deals.c.probability), 0).label("weighted"),
            )
            .where(shown)
            .group_by(deals.c.stage)
        ).mappings()
    }
    columns = []
    for stage in rules.STAGES:
        s = sums.get(stage)
        columns.append(
            {
                "stage": stage,
                "count": s["n"] if s else 0,
                "total_cents": s["total"] if s else 0,
                "expected_cents": (s["weighted"] + 50) // 100 if s else 0,
                "deals": by_stage[stage],
            }
        )
    weighted = sum(sums[s]["weighted"] for s in rules.OPEN_STAGES if s in sums)
    return {
        "open_total_cents": sum(c["total_cents"] for c in columns[:4]),
        "open_expected_cents": (weighted + 50) // 100,
        "columns": columns,
    }
