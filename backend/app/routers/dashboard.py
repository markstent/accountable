from datetime import date, datetime, time, timedelta

from fastapi import APIRouter
from sqlalchemy import Connection, case, func, select

from app import rules
from app.deps import Conn
from app.routers.activities import activity_item, activity_select
from app.schemas import Dashboard
from app.tables import activities, deals

router = APIRouter(tags=["dashboard"])

OPEN = rules.OPEN_STAGES
LAST_OPEN = len(OPEN) - 1


def stage_index(col, other=-1):
    return case(*[(col == s, i) for i, s in enumerate(OPEN)], else_=other)


def _first(n: int) -> date:
    year, month = divmod(n, 12)
    return date(year, month + 1, 1)


def month_starts(today: date) -> list[date]:
    base = today.year * 12 + today.month - 1
    return [_first(base - i) for i in range(11, -1, -1)]


def funnel(conn: Connection, since: datetime) -> list[dict]:
    history = (
        select(
            activities.c.deal_id,
            func.max(stage_index(activities.c.from_stage)).label("from_idx"),
            func.max(stage_index(activities.c.to_stage)).label("to_idx"),
        )
        .where(activities.c.type == "stage_change")
        .group_by(activities.c.deal_id)
        .subquery()
    )
    current = case(
        (deals.c.stage == "won", LAST_OPEN),
        (deals.c.stage == "lost", 0),
        else_=stage_index(deals.c.stage),
    )
    reached = func.max(
        current, func.coalesce(history.c.from_idx, -1), func.coalesce(history.c.to_idx, -1)
    ).label("reached")
    per_deal = (
        select(deals.c.stage, deals.c.value_cents, reached)
        .select_from(deals.outerjoin(history, history.c.deal_id == deals.c.id))
        .where(deals.c.created_at >= since)
        .subquery()
    )
    cols = []
    steps = [(s, per_deal.c.reached >= i) for i, s in enumerate(OPEN)] + [
        ("won", per_deal.c.stage == "won")
    ]
    for stage, cond in steps:
        cols.append(func.coalesce(func.sum(case((cond, 1), else_=0)), 0))
        cols.append(func.coalesce(func.sum(case((cond, per_deal.c.value_cents), else_=0)), 0))
    row = conn.execute(select(*cols)).one()
    return [
        {"stage": stage, "count": row[2 * i], "value_cents": row[2 * i + 1]}
        for i, (stage, _) in enumerate(steps)
    ]


@router.get("/dashboard", response_model=Dashboard)
def dashboard(conn: Conn):
    today = rules.today()
    starts = month_starts(today)
    window_start = starts[0]
    next_month = (today.replace(day=28) + timedelta(days=4)).replace(day=1)
    window_end = next_month - timedelta(days=1)
    months = {
        d.strftime("%Y-%m"): {
            "revenue_cents": 0,
            "won": 0,
            "lost": 0,
            "pipeline_added_cents": 0,
            "expected_added_cents": 0,
        }
        for d in starts
    }

    closed_month = func.strftime("%Y-%m", deals.c.close_date)
    for month, stage, n, total in conn.execute(
        select(closed_month, deals.c.stage, func.count(), func.sum(deals.c.value_cents))
        .where(
            deals.c.stage.in_(rules.CLOSED_STAGES),
            deals.c.close_date.between(window_start, window_end),
        )
        .group_by(closed_month, deals.c.stage)
    ):
        months[month]["won" if stage == "won" else "lost"] = n
        if stage == "won":
            months[month]["revenue_cents"] = total

    created_month = func.strftime("%Y-%m", deals.c.created_at)
    for month, total, weighted_added in conn.execute(
        select(
            created_month,
            func.sum(deals.c.value_cents),
            func.sum(deals.c.value_cents * deals.c.probability),
        )
        .where(
            deals.c.stage.in_(OPEN),
            deals.c.created_at >= datetime.combine(window_start, time.min),
            deals.c.created_at < datetime.combine(next_month, time.min),
        )
        .group_by(created_month)
    ):
        months[month]["pipeline_added_cents"] = total
        months[month]["expected_added_cents"] = (weighted_added + 50) // 100

    open_count, open_total, weighted = conn.execute(
        select(
            func.count(),
            func.coalesce(func.sum(deals.c.value_cents), 0),
            func.coalesce(func.sum(deals.c.value_cents * deals.c.probability), 0),
        ).where(deals.c.stage.in_(OPEN))
    ).one()

    series = [{"month": month, **counts} for month, counts in months.items()]
    won = sum(m["won"] for m in months.values())
    lost = sum(m["lost"] for m in months.values())

    followable = (activities.c.follow_up_date.is_not(None), activities.c.done.is_(False))
    overdue = conn.execute(
        activity_select()
        .where(*followable, activities.c.follow_up_date < today)
        .order_by(activities.c.follow_up_date, activities.c.occurred_at, activities.c.id)
    ).mappings()
    upcoming = conn.execute(
        activity_select()
        .where(*followable, activities.c.follow_up_date.between(today, today + timedelta(days=7)))
        .order_by(activities.c.follow_up_date, activities.c.occurred_at, activities.c.id)
    ).mappings()
    recent = conn.execute(
        activity_select()
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
        .limit(10)
    ).mappings()

    return {
        "today": today,
        "revenue_this_month_cents": series[-1]["revenue_cents"],
        "revenue_last_month_cents": series[-2]["revenue_cents"],
        "open_pipeline_cents": open_total,
        "open_deal_count": open_count,
        "expected_revenue_cents": (weighted + 50) // 100,
        "win_rate": won / (won + lost) if won + lost else None,
        "won_count_12m": won,
        "lost_count_12m": lost,
        "months": series,
        "funnel": funnel(conn, datetime.combine(window_start, time.min)),
        "follow_ups": {
            "overdue": [activity_item(r) for r in overdue],
            "upcoming": [activity_item(r) for r in upcoming],
        },
        "recent": [activity_item(r) for r in recent],
    }
