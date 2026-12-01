"""A database with 5,000 of each record, for the performance tests.

Run `uv run python tests/bigdata.py <db path>` from `backend/` to build one by hand;
`test_perf.py` imports it as `bigdata`, and `e2e/perf.spec.ts` runs it the same way as by hand.
Record 1 of each kind is the busy one: 200 linked records and 200 activities, so its page is the heavy case.
"""

import itertools
import random
import sys
from datetime import date, datetime, time, timedelta
from pathlib import Path

from sqlalchemy import insert

from app import rules
from app.db import make_engine, migrate
from app.tables import activities, contacts, deals, organizations

N = 5000
BUSY = 200
INDUSTRIES = [
    "Logistics",
    "Healthcare",
    "Software",
    "Retail",
    "Energy",
    "Education",
    "Manufacturing",
]
STAGES = list(rules.STAGES)


def build(path: Path, n: int = N) -> None:
    rng = random.Random(5000)
    today = rules.today()
    engine = make_engine(path)
    migrate(engine)

    def at(days_ago: int) -> datetime:
        return datetime.combine(
            today - timedelta(days=days_ago), time(rng.randint(8, 17), rng.randint(0, 59))
        )

    def day(offset: int) -> date:
        return today + timedelta(days=offset)

    stamp = at(400)
    org_rows = [
        {
            "id": i,
            "name": f"Org {i:04d} Holdings",
            "website": f"https://org{i}.example.com",
            "industry": INDUSTRIES[i % 7],
            "notes": f"Notes for organization {i}",
            "created_at": stamp,
            "updated_at": stamp,
        }
        for i in range(1, n + 1)
    ]
    contact_rows = [
        {
            "id": i,
            "name": f"Contact {i:04d} Person",
            "email": f"person{i}@org{i}.example.com",
            "phone": f"+1 555 {i:07d}",
            "job_title": f"Title {i % 40}",
            "organization_id": 1 if i <= BUSY else rng.choice([None, rng.randint(1, n)]),
            "status": rng.choice(["lead", "qualified", "customer"]),
            "created_at": stamp,
            "updated_at": stamp,
        }
        for i in range(1, n + 1)
    ]
    deal_rows, history = [], []
    for i in range(1, n + 1):
        stage = rng.choices(STAGES, weights=[60, 15, 10, 8, 5, 2])[0]
        closed = stage in ("won", "lost")
        close = (
            day(-rng.randint(0, 80))
            if closed
            else (None if rng.random() < 0.1 else day(rng.randint(-30, 90)))
        )
        deal_rows.append(
            {
                "id": i,
                "name": f"Deal {i:04d} Project",
                "organization_id": 1 if i <= BUSY else rng.choice([None, rng.randint(1, n)]),
                "contact_id": 1 if i <= BUSY else rng.choice([None, rng.randint(1, n)]),
                "stage": stage,
                "value_cents": rng.randint(0, 500_000) * 100,
                "probability": rules.USUAL_PROBABILITY[stage],
                "close_date": close,
                "position": float(i),
                "created_at": stamp,
                "updated_at": stamp,
            }
        )
        if stage != "new":
            # A believable trail: new, then each open stage up to the current one; lost leaves from qualified.
            trail = {
                "won": ["new", "qualified", "proposal", "won"],
                "lost": ["new", "qualified", "lost"],
            }
            trail = trail.get(stage, STAGES[: STAGES.index(stage) + 1])
            for a, b in itertools.pairwise(trail):
                history.append(
                    {
                        "type": "stage_change",
                        "contact_id": None,
                        "deal_id": i,
                        "description": None,
                        "follow_up_date": None,
                        "from_stage": a,
                        "to_stage": b,
                        "occurred_at": at(rng.randint(0, 300)),
                        "done": False,
                        "created_at": stamp,
                        "updated_at": stamp,
                    }
                )
    act_rows = []
    for i in range(1, n + 1):
        busy = i <= BUSY
        on_deal = i % 2 == 0 if busy else rng.random() < 0.5
        kind = rng.choice(["note", "call", "email"])
        follow = None
        if rng.random() < 0.3:
            follow = day(rng.randint(-20, 20))
        act_rows.append(
            {
                "type": kind,
                "from_stage": None,
                "to_stage": None,
                "contact_id": None if on_deal else (1 if busy else rng.randint(1, n)),
                "deal_id": (1 if busy else rng.randint(1, n)) if on_deal else None,
                "description": f"{kind.title()} number {i} about the project",
                "occurred_at": at(rng.randint(0, 300)),
                "follow_up_date": follow,
                "done": bool(follow and rng.random() < 0.4),
                "created_at": stamp,
                "updated_at": stamp,
            }
        )
    with engine.begin() as conn:
        conn.execute(insert(organizations), org_rows)
        conn.execute(insert(contacts), contact_rows)
        conn.execute(insert(deals), deal_rows)
        conn.execute(insert(activities), act_rows + history)
    engine.dispose()


if __name__ == "__main__":
    build(Path(sys.argv[1]))
