from datetime import date, timedelta

TODAY = date(2026, 11, 27)


def get(client) -> dict:
    r = client.get("/api/dashboard")
    assert r.status_code == 200
    return r.json()


def month_keys(d: dict) -> list[str]:
    return [m["month"] for m in d["months"]]


def test_empty_database(client, fixed_today):
    fixed_today(TODAY)
    d = get(client)
    assert d["today"] == "2026-11-27"
    assert d["win_rate"] is None and d["won_count_12m"] == 0 and d["lost_count_12m"] == 0
    assert (d["revenue_this_month_cents"], d["revenue_last_month_cents"]) == (0, 0)
    assert (d["open_pipeline_cents"], d["open_deal_count"], d["expected_revenue_cents"]) == (
        0,
        0,
        0,
    )
    assert len(d["months"]) == 12
    assert all(
        m["revenue_cents"]
        == m["won"]
        == m["lost"]
        == m["pipeline_added_cents"]
        == m["expected_added_cents"]
        == 0
        for m in d["months"]
    )
    assert [(f["stage"], f["count"], f["value_cents"]) for f in d["funnel"]] == [
        (s, 0, 0) for s in ("new", "qualified", "proposal", "negotiation", "won")
    ]
    assert d["follow_ups"] == {"overdue": [], "upcoming": []} and d["recent"] == []


def test_twelve_months_cross_the_year_and_end_with_this_month(client, fixed_today):
    fixed_today(date(2026, 1, 15))
    keys = month_keys(get(client))
    assert keys == [
        "2025-02",
        "2025-03",
        "2025-04",
        "2025-05",
        "2025-06",
        "2025-07",
        "2025-08",
        "2025-09",
        "2025-10",
        "2025-11",
        "2025-12",
        "2026-01",
    ]


def test_month_ends_and_leap_day(client, fixed_today):
    fixed_today(date(2026, 3, 31))
    keys = month_keys(get(client))
    assert keys[0] == "2025-04" and keys[-1] == "2026-03"
    fixed_today(date(2024, 2, 29))
    keys = month_keys(get(client))
    assert keys[0] == "2023-03" and keys[-1] == "2024-02" and len(set(keys)) == 12
    fixed_today(date(2026, 12, 31))
    keys = month_keys(get(client))
    assert keys[0] == "2026-01" and keys[-1] == "2026-12"


def test_revenue_counted_in_close_date_month_and_window_edges(client, api, fixed_today):
    fixed_today(date(2026, 1, 31))
    api.deal("this end", stage="won", close_date="2026-01-31", value_cents=10000)
    api.deal("this start", stage="won", close_date="2026-01-01", value_cents=5000)
    api.deal("last", stage="won", close_date="2025-12-31", value_cents=2000)
    api.deal("first month", stage="won", close_date="2025-02-01", value_cents=700)
    api.deal("too old", stage="won", close_date="2025-01-31", value_cents=999)
    api.deal("future", stage="won", close_date="2026-02-01", value_cents=888)
    api.deal("lost", stage="lost", close_date="2025-12-15", value_cents=4000)
    api.deal("lost old", stage="lost", close_date="2025-01-31", value_cents=4000)
    api.deal("open", stage="proposal", close_date="2026-01-10", value_cents=1)
    d = get(client)
    assert d["revenue_this_month_cents"] == 15000 and d["revenue_last_month_cents"] == 2000
    by = {m["month"]: m for m in d["months"]}
    assert by["2025-02"]["revenue_cents"] == 700 and by["2025-02"]["won"] == 1
    assert (
        by["2025-12"]["won"] == 1
        and by["2025-12"]["lost"] == 1
        and by["2025-12"]["revenue_cents"] == 2000
    )
    assert by["2026-01"]["won"] == 2 and by["2026-01"]["lost"] == 0
    assert sum(m["revenue_cents"] for m in d["months"]) == 17700
    assert [
        m["revenue_cents"]
        for m in d["months"]
        if m["month"] not in ("2025-02", "2025-12", "2026-01")
    ] == [0] * 9
    assert (d["won_count_12m"], d["lost_count_12m"]) == (4, 1)
    assert d["win_rate"] == 0.8


def test_win_rate_all_lost_is_zero(client, api, fixed_today):
    fixed_today(TODAY)
    api.deal("l", stage="lost")
    assert get(client)["win_rate"] == 0.0


def test_open_figures_and_pipeline_added_by_creation_month(client, api, fixed_today):
    fixed_today(date(2025, 6, 10))
    api.deal("a", stage="new", value_cents=3000)
    api.deal("won", stage="won", value_cents=77777)
    fixed_today(date(2025, 6, 30))
    api.deal("b", stage="negotiation", value_cents=1000)
    fixed_today(date(2025, 1, 31))
    api.deal("before window", stage="new", value_cents=9999)
    fixed_today(date(2026, 1, 15))
    d = get(client)
    by = {m["month"]: m for m in d["months"]}
    assert by["2025-06"]["pipeline_added_cents"] == 4000
    assert by["2025-06"]["expected_added_cents"] == (3000 * 10 + 1000 * 75 + 50) // 100
    assert (
        sum(m["expected_added_cents"] for m in d["months"]) == by["2025-06"]["expected_added_cents"]
    )
    assert sum(m["pipeline_added_cents"] for m in d["months"]) == 4000
    assert d["open_pipeline_cents"] == 13999 and d["open_deal_count"] == 3
    assert d["expected_revenue_cents"] == (3000 * 10 + 1000 * 75 + 9999 * 10 + 50) // 100


def test_follow_ups_edges_and_ordering(client, api, fixed_today):
    fixed_today(TODAY)
    c, deal = api.contact("Jo"), api.deal("Big")
    day = lambda n: str(TODAY + timedelta(days=n))
    api.activity("contacts", c["id"], "overdue newer", follow_up_date=day(-1))
    api.activity("deals", deal["id"], "overdue older", follow_up_date=day(-10))
    api.activity("contacts", c["id"], "today", follow_up_date=day(0))
    api.activity("contacts", c["id"], "plus7", follow_up_date=day(7))
    api.activity("contacts", c["id"], "plus8", follow_up_date=day(8))
    api.activity("contacts", c["id"], "done past", follow_up_date=day(-3), done=True)
    api.activity("contacts", c["id"], "done soon", follow_up_date=day(2), done=True)
    api.activity("contacts", c["id"], "no follow-up")
    d = get(client)["follow_ups"]
    assert [a["description"] for a in d["overdue"]] == ["overdue older", "overdue newer"]
    assert all(a["is_overdue"] for a in d["overdue"])
    assert [a["description"] for a in d["upcoming"]] == ["today", "plus7"]
    assert not any(a["is_overdue"] for a in d["upcoming"])
    assert d["overdue"][0]["deal_name"] == "Big" and d["upcoming"][0]["contact_name"] == "Jo"


def test_marking_done_removes_a_follow_up(client, api, fixed_today):
    fixed_today(TODAY)
    a = api.activity("contacts", api.contact("Jo")["id"], follow_up_date=str(TODAY))
    assert len(get(client)["follow_ups"]["upcoming"]) == 1
    client.patch(f"/api/activities/{a['id']}", json={"done": True})
    assert get(client)["follow_ups"]["upcoming"] == []
    client.patch(f"/api/activities/{a['id']}", json={"done": False})
    assert len(get(client)["follow_ups"]["upcoming"]) == 1


def test_recent_is_the_ten_newest_including_stage_changes(client, api, fixed_today):
    fixed_today(TODAY)
    c, deal = api.contact("Jo"), api.deal("Big")
    for i in range(1, 12):
        api.activity("contacts", c["id"], f"n{i}", occurred_at=f"2026-11-{i:02d}T10:00:00")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    recent = get(client)["recent"]
    assert len(recent) == 10
    assert recent[0]["type"] == "stage_change" and recent[0]["deal_name"] == "Big"
    assert [a["description"] for a in recent[1:]] == [f"n{i}" for i in range(11, 2, -1)]


def test_funnel_from_known_histories(client, api, fixed_today):
    def at(day: date) -> None:
        fixed_today(day)

    def patch(deal: dict, **body) -> None:
        assert client.patch(f"/api/deals/{deal['id']}", json=body).status_code == 200

    at(date(2025, 6, 30))
    api.deal("just outside", stage="new", value_cents=9999)
    at(date(2025, 7, 1))
    api.deal("window start", stage="new", value_cents=1)
    at(date(2026, 6, 1))
    api.deal("proposal never moved", stage="proposal", value_cents=100)
    lost = api.deal("lost from negotiation", stage="new", value_cents=200)
    patch(lost, stage="negotiation")
    patch(lost, stage="lost")
    won = api.deal("won", stage="new", value_cents=400)
    patch(won, stage="won")
    api.deal("still new", stage="new", value_cents=50)
    lost_q = api.deal("lost from qualified", stage="new", value_cents=20)
    patch(lost_q, stage="qualified")
    patch(lost_q, stage="lost")
    back = api.deal("went backwards", stage="negotiation", value_cents=7)
    patch(back, stage="new")
    direct_lost = api.deal("created lost", stage="lost", value_cents=5)
    assert direct_lost["stage"] == "lost"

    funnel = {f["stage"]: (f["count"], f["value_cents"]) for f in get(client)["funnel"]}
    # new: window start 1, proposal 100, lost 200, won 400, still new 50, lost_q 20, back 7
    # created lost, no history: counts at new only
    assert funnel["new"] == (8, 1 + 100 + 200 + 400 + 50 + 20 + 7 + 5)
    assert funnel["qualified"] == (5, 100 + 200 + 400 + 20 + 7)
    assert funnel["proposal"] == (4, 100 + 200 + 400 + 7)
    assert funnel["negotiation"] == (3, 200 + 400 + 7)
    assert funnel["won"] == (1, 400)
