import argparse
import random
import re
import sys
from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection, Engine, delete, insert

from app import config, rules
from app.db import make_engine, migrate
from app.tables import activities, contacts, deals, organizations

ORGS = [
    ("Northwind Logistics", "Logistics", "Regional freight and warehousing, 400 staff. Renewing carrier contracts this year."),
    ("Harbor Freight Partners", "Logistics", "Port-side forwarder. Interested in tracking tools."),
    ("Summit Cargo Group", "Logistics", None),
    ("Bluebird Health Network", "Healthcare", "Eleven clinics across two states. Slow procurement, needs board sign-off."),
    ("Meridian Care Services", "Healthcare", "Home care provider growing by acquisition."),
    ("Lakeside Dental Group", "Healthcare", None),
    ("Cedar Ridge Capital", "Financial services", "Boutique asset manager. Strict security reviews."),
    ("Fairway Credit Union", "Financial services", "Members-first culture. Budget set each October."),
    ("Ironclad Insurance Brokers", "Financial services", None),
    ("Granite Works Manufacturing", "Manufacturing", "Machined parts for the automotive sector."),
    ("Pioneer Plastics", "Manufacturing", "Two plants, older ERP, wants better reporting."),
    ("Alder Packaging Co", "Manufacturing", None),
    ("Oakfield University", "Education", "Public university, procurement runs through a tender process."),
    ("Brightpath Learning", "Education", "Online tutoring company, fast moving."),
    ("Riverside School District", "Education", None),
    ("Willow & Finch Retail", "Retail", "Forty home goods stores. Peak season is Q4."),
    ("Urban Thread Apparel", "Retail", "Direct to consumer, growing quickly."),
    ("Corner Market Co-op", "Retail", None),
    ("Quanta Software Labs", "Software", "Product company, 120 engineers. Wants help with data platform."),
    ("Pixelforge Studios", "Software", "Small team building a SaaS scheduling tool."),
    ("Nimbus Analytics", "Software", "Reseller partner as well as a client."),
    ("Solstice Energy Partners", "Energy", "Solar developer with projects in six states."),
    ("Tidewater Utilities", "Energy", "Municipal utility, long sales cycle."),
    ("Keystone Consulting", "Professional services", "Management consultancy, 60 people."),
    ("Evergreen Property Group", "Real estate", None),
]

FIRST = ["Alex", "Priya", "Marcus", "Elena", "Tom", "Aisha", "Daniel", "Grace", "Omar", "Sofia", "Liam", "Hannah", "Rahul", "Chloe", "Ben", "Mei", "Jack", "Nadia", "Oliver", "Isabel", "Wei", "Fiona", "Carlos", "Yuki", "Peter", "Amara", "Sean", "Leila", "Victor", "Maya", "Ethan", "Zoe", "Hugo", "Tanya", "Noah", "Ingrid", "Dev", "Claire", "Felix", "Rosa"]
LAST = ["Anderson", "Patel", "Nguyen", "Okafor", "Brennan", "Schultz", "Moreno", "Whitfield", "Haddad", "Kowalski", "Reyes", "Lindqvist", "Sharma", "Fitzgerald", "Tanaka", "Osei", "Calloway", "Moretti", "Bishop", "Varga", "Duffy", "Castellano", "Park", "Abara", "Holloway", "Novak", "Singh", "Delacroix", "Ferreira", "Gallagher", "Ibrahim", "Larsen", "Mbeki", "Pruitt", "Quinn", "Rosenthal", "Sutherland", "Thornton", "Underwood", "Voss"]
TITLES = ["Operations Manager", "IT Director", "Head of Procurement", "CFO", "COO", "VP Engineering", "Marketing Director", "Office Manager", "Data Lead", "Managing Partner", "Customer Success Lead", "Finance Manager", "Head of Digital", "Product Manager", "CEO", "Program Manager"]
DEAL_NAMES = [
    "Data Warehouse Migration", "Support Portal Rebuild", "Fleet Tracking Platform", "Annual Support Retainer", "Cloud Cost Review",
    "Patient Scheduling System", "CRM Rollout", "Security Audit", "Reporting Dashboard", "ERP Integration",
    "Mobile App Refresh", "Compliance Automation", "Warehouse Analytics", "Website Redesign", "Billing System Upgrade",
    "Customer Data Platform", "Training Programme", "API Gateway Project", "Process Mapping Workshop", "Inventory Forecasting",
    "Identity and Access Rollout", "Intranet Rebuild", "Managed IT Services", "Document Management System", "Contract Lifecycle Tool",
    "Learning Portal Build", "Payments Integration", "Disaster Recovery Plan", "Data Quality Programme", "Field Service App",
    "Self-Service Portal", "Analytics Starter Pack", "Procurement Workflow", "HR Systems Review", "Onboarding Automation",
    "Quality Inspection Tool", "Route Optimisation Pilot", "Member Portal Redesign", "Risk Reporting Suite", "Email Migration",
    "Point of Sale Upgrade", "Telemetry Pipeline", "Platform Health Check", "Order Management Build", "Digital Strategy Sprint",
    "Energy Usage Dashboard", "Network Refresh", "Vendor Portal", "Machine Learning Pilot", "Knowledge Base Launch",
    "Data Lake Setup", "Support Desk Rollout", "Forecasting Model", "Subscription Billing Build", "Asset Tracking System",
    "Customer Survey Programme", "Workflow Automation", "Open Banking Connector", "Quarterly Advisory Package", "Single Sign-On Project",
]
NOTES = ["Met at the industry conference, keen to follow up", "Prefers email over calls", "Decision needs sign-off from the board", "Budget confirmed for this year", "Sent the case study they asked for", "Competitor is also pitching", "Wants a fixed price", "Reviewed requirements together", "Happy with the proposal, checking with finance", "Asked for references from similar clients", "Concerned about the timeline", "Introduced me to their IT lead"]
CALLS = ["Call about renewal terms", "Discovery call, covered goals and timeline", "Checked in on budget approval", "Walked through the demo", "Call to resolve integration questions", "Intro call, agreed next steps", "Pricing discussion", "Quick call to confirm the start date"]
EMAILS = ["Sent revised quote", "Sent the proposal document", "Shared case study and references", "Email with the project timeline", "Sent meeting notes and actions", "Follow-up email after the demo", "Sent contract for review", "Replied to security questionnaire"]
FOLLOW_UPS = [("note", NOTES), ("call", CALLS), ("email", EMAILS)]


def slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", s.lower())


def seed(conn: Connection, today: date | None = None) -> None:
    today = today or rules.today()
    rng = random.Random(20261127)

    def at(d: date) -> datetime:
        return datetime.combine(d, time(rng.randint(8, 17), rng.randint(0, 59)))

    def days_ago(lo: int, hi: int) -> date:
        return today - timedelta(days=rng.randint(lo, hi))

    # Organizations
    domains = {}
    org_rows = []
    for i, (name, industry, notes) in enumerate(ORGS, 1):
        domains[i] = slug(name) + ".com"
        created = at(days_ago(365, 548))
        org_rows.append(dict(id=i, name=name, website=f"https://www.{domains[i]}", industry=industry, notes=notes, created_at=created, updated_at=created))
    conn.execute(insert(organizations), org_rows)

    # Contacts
    statuses = ["lead"] * 35 + ["qualified"] * 20 + ["customer"] * 25
    rng.shuffle(statuses)
    pairs = rng.sample([(f, l) for f in FIRST for l in LAST], 80)
    org_ids = [None] * 8 + [(i % 25) + 1 for i in range(25)] + [rng.randint(1, 25) for _ in range(47)]
    rng.shuffle(org_ids)
    contact_rows = []
    contacts_by_org: dict[int, list[int]] = {}
    for i, ((first, last), status, org_id) in enumerate(zip(pairs, statuses, org_ids), 1):
        created = at(days_ago(150, 360))
        domain = domains[org_id] if org_id else rng.choice(["gmail.com", "outlook.com", "icloud.com"])
        contact_rows.append(dict(
            id=i, name=f"{first} {last}", email=f"{first}.{last}@{domain}".lower(),
            phone=f"+1 (415) 555-01{rng.randint(0, 99):02d}", job_title=rng.choice(TITLES),
            organization_id=org_id, status=status, created_at=created, updated_at=created,
        ))
        if org_id:
            contacts_by_org.setdefault(org_id, []).append(i)
    conn.execute(insert(contacts), contact_rows)

    # Deals
    stages = ["new"] * 9 + ["qualified"] * 8 + ["proposal"] * 8 + ["negotiation"] * 7 + ["won"] * 16 + ["lost"] * 12
    names = DEAL_NAMES[:]
    rng.shuffle(names)
    no_org = set(rng.sample(range(60), 4))
    no_contact = set(rng.sample([i for i in range(60) if i not in no_org], 4))

    # History stays before today, so on the 1st the twelve closing months are the whole months before this one.
    skip = 1 if today.day == 1 else 0

    def month_date(k: int) -> date:
        y, m = divmod(today.year * 12 + today.month - 1 - k - skip, 12)
        top = today.day - 1 if k + skip == 0 else 28
        return date(y, m + 1, rng.randint(1, top))

    won_months = list(range(12)) + [rng.randint(0, 11) for _ in range(4)]
    lost_months = list(range(12))
    open_idx = {s: [i for i, x in enumerate(stages) if x == s] for s in rules.OPEN_STAGES}
    late = {open_idx[s][0] for s in rules.OPEN_STAGES}
    undated = {open_idx["new"][1], open_idx["qualified"][1]}
    hand_prob = {open_idx["qualified"][2], open_idx["proposal"][1], open_idx["negotiation"][1]}
    hand_values = {"qualified": 40, "proposal": 65, "negotiation": 90}

    # Northwind Logistics (id 1) gets a few deals so searching "north" finds them
    northwind = {open_idx["proposal"][2], open_idx["negotiation"][2], stages.index("won")} - no_org

    deal_rows = []
    history = []  # (deal_id, from, to, date) before time-of-day
    for i, stage in enumerate(stages):
        org_id = None if i in no_org else rng.randint(1, 25)
        if i in northwind:
            org_id = 1
        if i in no_contact:
            contact_id = None
        elif org_id is None:
            contact_id = rng.randint(1, 80)
        else:
            contact_id = rng.choice(contacts_by_org[org_id])
        if stage in rules.CLOSED_STAGES:
            close = month_date((won_months if stage == "won" else lost_months).pop())
            created = close - timedelta(days=rng.randint(30, 150))
        else:
            created = days_ago(20, 300)
            if i in late:
                close = today - timedelta(days=rng.randint(3, 20))
            elif i in undated:
                close = None
            else:
                close = today + timedelta(days=rng.randint(5, 88))
        probability = rules.USUAL_PROBABILITY[stage]
        if i in hand_prob:
            probability = hand_values[stage]
        dollars = min(250_000, int(5000 * 50 ** rng.random()) // 100 * 100)
        deal_rows.append(dict(
            id=i + 1, name=names[i], organization_id=org_id, contact_id=contact_id, stage=stage,
            value_cents=dollars * 100, probability=probability, close_date=close, position=0.0,
            created_at=at(created), updated_at=at(created),
        ))
        # stage history
        if stage == "new":
            continue
        if stage == "lost":
            path = list(rules.OPEN_STAGES[: rng.randint(1, 4)]) + ["lost"]
        else:
            path = list(rules.OPEN_STAGES[: rules.STAGES.index(stage) + 1]) + (["won"] if stage == "won" else [])
        end = min(close, today) if close and stage in rules.CLOSED_STAGES else today
        offsets = sorted(rng.sample(range(1, (end - created).days), len(path) - 1))
        for (a, b), off in zip(zip(path, path[1:]), offsets):
            history.append((i + 1, a, b, created + timedelta(days=off)))
        if stage in rules.CLOSED_STAGES:
            # Entering Won or Lost sets the close date to that day.
            history[-1] = (*history[-1][:3], close)

    # Positions: open columns by close date, closed columns newest first
    for stage in rules.STAGES:
        col = [r for r in deal_rows if r["stage"] == stage]
        if stage in rules.CLOSED_STAGES:
            col.sort(key=lambda r: r["close_date"], reverse=True)
        else:
            col.sort(key=lambda r: (r["close_date"] is None, r["close_date"] or today))
        for id_, pos in rules.renumber([r["id"] for r in col]).items():
            deal_rows[id_ - 1]["position"] = pos

    act_rows = []
    for deal_id, a, b, d in history:
        when = at(d)
        act_rows.append(dict(type="stage_change", deal_id=deal_id, from_stage=a, to_stage=b, occurred_at=when, created_at=when, updated_at=when))
        row = deal_rows[deal_id - 1]
        row["updated_at"] = max(row["updated_at"], when)
    conn.execute(insert(deals), deal_rows)

    # Notes, calls and emails
    open_deals = [r for r in deal_rows if r["stage"] in rules.OPEN_STAGES]
    plan = (
        [("overdue", rng.randint(1, 14)) for _ in range(8)]
        + [("upcoming", 0)] * 2 + [("upcoming", 1)] * 2 + [("upcoming", rng.randint(2, 7)) for _ in range(4)]
        + [("later", rng.randint(8, 30)) for _ in range(3)]
        + [("done", rng.randint(2, 60)) for _ in range(10)]
    )
    plan += [("plain", 0)] * (250 - len(act_rows) - len(plan))
    for kind, n in plan:
        type_, texts = rng.choice(FOLLOW_UPS)
        follow = None
        done = False
        if kind == "plain":
            occurred = days_ago(1, 180)
        elif kind in ("overdue", "done"):
            follow = today - timedelta(days=n)
            occurred = follow - timedelta(days=rng.randint(1, 20))
            done = kind == "done"
        else:
            follow = today + timedelta(days=n)
            occurred = days_ago(1, 30)
        target = {}
        if kind == "plain" and rng.random() < 0.45 or kind != "plain" and rng.random() < 0.5:
            target["contact_id"] = rng.randint(1, 80)
        else:
            target["deal_id"] = rng.choice(open_deals if kind != "plain" else deal_rows)["id"]
        when = at(occurred)
        act_rows.append(dict(
            type=type_, description=rng.choice(texts), occurred_at=when, created_at=when, updated_at=when,
            follow_up_date=follow, done=done, **target,
        ))
    act_rows.sort(key=lambda r: r["occurred_at"])
    conn.execute(insert(activities), [{"follow_up_date": None, "done": False, "description": None, "from_stage": None, "to_stage": None, "contact_id": None, "deal_id": None, **r} for r in act_rows])


def reset(engine: Engine) -> None:
    with engine.begin() as conn:
        for table in (activities, deals, contacts, organizations):
            conn.execute(delete(table))
        seed(conn)


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m app.seed")
    parser.add_argument("--yes", action="store_true", help="skip the question")
    args = parser.parse_args()
    engine = make_engine(config.db_path())
    migrate(engine)
    if not args.yes:
        print("Warning: this deletes every change and brings back the sample data.")
        if input("Type yes to reset Accountable to the sample data: ").strip() != "yes":
            print("Nothing changed.")
            sys.exit(1)
    reset(engine)
    print("Accountable has been reset to the sample data.")


if __name__ == "__main__":
    main()
