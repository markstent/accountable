from datetime import date, timedelta

from app import rules

TODAY = date(2026, 11, 27)


def board(client) -> dict:
    r = client.get("/api/pipeline")
    assert r.status_code == 200
    return r.json()


def column(client, stage: str) -> dict:
    return next(c for c in board(client)["columns"] if c["stage"] == stage)


def order(client, stage: str) -> list[str]:
    return [d["name"] for d in column(client, stage)["deals"]]


def move(client, deal: dict, stage: str, above=None, below=None):
    return client.post(
        f"/api/deals/{deal['id']}/move",
        json={"stage": stage, "above_id": above and above["id"], "below_id": below and below["id"]},
    )


def test_empty_board_has_six_columns_in_order(client):
    b = board(client)
    assert [c["stage"] for c in b["columns"]] == list(rules.STAGES)
    assert all(c["count"] == 0 and c["total_cents"] == 0 and c["deals"] == [] for c in b["columns"])
    assert b["open_total_cents"] == 0 and b["open_expected_cents"] == 0


def test_open_deals_by_column_ordered_by_position_with_card_shape(client, api):
    org, c = api.org("Acme"), api.contact("Jo")
    api.deal("first", stage="proposal")
    api.deal(
        "second",
        stage="proposal",
        organization_id=org["id"],
        contact_id=c["id"],
        close_date="2020-01-01",
    )
    api.deal("other", stage="new")
    assert order(client, "proposal") == ["second", "first"]
    card = column(client, "proposal")["deals"][0]
    assert (
        card["organization_name"] == "Acme"
        and card["contact_name"] == "Jo"
        and card["is_late"] is True
    )
    assert {"value_cents", "expected_cents", "close_date", "position", "probability"} <= card.keys()


def test_won_and_lost_window_edges(client, api, fixed_today):
    fixed_today(TODAY)
    edge = TODAY - timedelta(days=90)
    api.deal("won edge", stage="won", close_date=str(edge), value_cents=100)
    api.deal("won old", stage="won", close_date=str(edge - timedelta(days=1)), value_cents=1000)
    api.deal("lost edge", stage="lost", close_date=str(edge), value_cents=10)
    api.deal("lost old", stage="lost", close_date=str(edge - timedelta(days=1)), value_cents=10000)
    api.deal("won today", stage="won", value_cents=1)
    won, lost = column(client, "won"), column(client, "lost")
    assert sorted(order(client, "won")) == ["won edge", "won today"]
    assert (won["count"], won["total_cents"]) == (2, 101)
    assert order(client, "lost") == ["lost edge"]
    assert (lost["count"], lost["total_cents"]) == (1, 10)
    assert client.get("/api/deals").json()["total"] == 5


def test_totals_count_every_deal_in_a_column(client, api):
    for i in range(3):
        api.deal(f"p{i}", stage="proposal", value_cents=1001)
    api.deal("n", stage="negotiation", value_cents=500)
    api.deal("w", stage="won", value_cents=999999)
    b = board(client)
    proposal = b["columns"][2]
    assert (proposal["count"], proposal["total_cents"], proposal["expected_cents"]) == (
        3,
        3003,
        1502,
    )
    assert b["columns"][3]["expected_cents"] == 375
    assert b["open_total_cents"] == 3503
    assert b["open_expected_cents"] == (3003 * 50 + 500 * 75 + 50) // 100


def test_move_between_columns_writes_stage_change_probability_and_close_date(
    client, api, fixed_today
):
    fixed_today(TODAY)
    d = api.deal("d", stage="negotiation")
    r = move(client, d, "won")
    assert r.status_code == 200
    body = r.json()
    assert (body["stage"], body["probability"], body["close_date"]) == ("won", 100, "2026-11-27")
    items = client.get(f"/api/deals/{d['id']}/timeline").json()["items"]
    assert [(i["from_stage"], i["to_stage"]) for i in items] == [("negotiation", "won")]
    assert order(client, "won") == ["d"] and order(client, "negotiation") == []


def test_move_between_neighbours_in_another_column(client, api):
    a, b = api.deal("a", stage="qualified"), api.deal("b", stage="qualified")
    d = api.deal("d", stage="new", probability=3)
    assert order(client, "qualified") == ["b", "a"]
    r = move(client, d, "qualified", above=b, below=a)
    assert r.json()["probability"] == 25
    assert order(client, "qualified") == ["b", "d", "a"]
    assert order(client, "new") == []


def test_move_into_a_column_with_no_neighbours_and_out_of_won(client, api, fixed_today):
    fixed_today(TODAY)
    d = api.deal("d", stage="won", close_date="2026-11-01")
    body = move(client, d, "lost").json()
    assert (body["probability"], body["close_date"]) == (0, "2026-11-27")
    body = move(client, d, "proposal").json()
    assert (body["probability"], body["close_date"]) == (50, "2026-11-27")


def test_move_within_a_column_keeps_stage_and_writes_no_stage_change(client, api):
    a = api.deal("a", stage="qualified", probability=33)
    b = api.deal("b", stage="qualified")
    c = api.deal("c", stage="qualified")
    assert order(client, "qualified") == ["c", "b", "a"]
    r = move(client, a, "qualified", below=c)
    assert (
        r.status_code == 200 and r.json()["probability"] == 33 and r.json()["stage"] == "qualified"
    )
    assert order(client, "qualified") == ["a", "c", "b"]
    move(client, a, "qualified", above=b)
    assert order(client, "qualified") == ["c", "b", "a"]
    move(client, c, "qualified", above=b, below=a)
    assert order(client, "qualified") == ["b", "c", "a"]
    for deal in (a, b, c):
        assert client.get(f"/api/deals/{deal['id']}/timeline").json()["total"] == 0


def test_bad_neighbours_are_422_and_change_nothing(client, api):
    a = api.deal("a", stage="qualified")
    d = api.deal("d", stage="new")
    wrong_column = api.deal("w", stage="proposal")
    before = board(client)
    cases = [
        {"stage": "qualified", "above_id": 999},
        {"stage": "qualified", "below_id": 999},
        {"stage": "qualified", "above_id": d["id"]},
        {"stage": "qualified", "below_id": d["id"]},
        {"stage": "qualified", "above_id": wrong_column["id"]},
        {"stage": "qualified", "above_id": a["id"], "below_id": wrong_column["id"]},
        {"stage": "qualified", "above_id": a["id"], "below_id": 999},
        {"stage": "nowhere"},
    ]
    for body in cases:
        r = client.post(f"/api/deals/{d['id']}/move", json=body)
        assert r.status_code == 422, body
        assert board(client) == before
        assert client.get(f"/api/deals/{d['id']}/timeline").json()["total"] == 0
    assert client.post("/api/deals/999/move", json={"stage": "new"}).status_code == 404


def test_sixty_drops_in_the_same_gap_stay_in_order(client, api):
    bottom = api.deal("bottom", stage="qualified")
    top = api.deal("top", stage="qualified")
    assert order(client, "qualified") == ["top", "bottom"]
    expected = ["top", "bottom"]
    below = bottom
    for i in range(60):
        d = api.deal(f"x{i}", stage="new")
        r = move(client, d, "qualified", above=top, below=below)
        below = d
        assert r.status_code == 200
        expected.insert(1, f"x{i}")
        assert order(client, "qualified") == expected, i
    positions = [d["position"] for d in column(client, "qualified")["deals"]]
    assert positions == sorted(positions) and len(set(positions)) == len(positions)


def test_renumbering_within_one_column_keeps_order(client, api):
    b = api.deal("b", stage="qualified")
    m = api.deal("m", stage="qualified")
    t = api.deal("t", stage="qualified")
    assert order(client, "qualified") == ["t", "m", "b"]
    for _ in range(45):
        assert move(client, b, "qualified", above=t, below=m).status_code == 200
        assert order(client, "qualified") == ["t", "b", "m"]
        assert move(client, m, "qualified", above=t, below=b).status_code == 200
        assert order(client, "qualified") == ["t", "m", "b"]
