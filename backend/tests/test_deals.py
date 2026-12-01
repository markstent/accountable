from datetime import date, timedelta

import pytest

from app import rules

TODAY = date(2026, 11, 27)


def test_create_with_only_a_name(api):
    d = api.deal("Big")
    assert d["stage"] == "new" and d["probability"] == 10 and d["value_cents"] == 0
    assert d["organization_id"] is None and d["contact_id"] is None
    assert d["organization_name"] is None and d["contact_name"] is None
    assert d["close_date"] is None and d["is_late"] is False and d["expected_cents"] == 0


def test_names_trimmed_and_required_and_values_checked(client, api):
    assert api.deal("  Big ")["name"] == "Big"
    bad = [
        {},
        {"name": " "},
        {"name": "x", "value_cents": -1},
        {"name": "x", "probability": 101},
        {"name": "x", "probability": -1},
        {"name": "x", "stage": "closed"},
        {"name": "x", "close_date": "soon"},
    ]
    for body in bad:
        assert client.post("/api/deals", json=body).status_code == 422, body


def test_links_must_exist(client):
    r = client.post("/api/deals", json={"name": "x", "organization_id": 5})
    assert r.status_code == 422 and r.json() == {"detail": "Organization not found"}
    r = client.post("/api/deals", json={"name": "x", "contact_id": 5})
    assert r.status_code == 422 and r.json() == {"detail": "Contact not found"}


@pytest.mark.parametrize("stage", rules.STAGES)
def test_default_probability_follows_stage(api, stage):
    assert api.deal("d", stage=stage)["probability"] == rules.USUAL_PROBABILITY[stage]


def test_hand_set_probability_kept_on_create(api):
    assert api.deal("d", stage="proposal", probability=60)["probability"] == 60
    assert api.deal("d", stage="new", probability=0)["probability"] == 0


def test_won_and_lost_get_close_date_today_unless_given(api, fixed_today):
    fixed_today(TODAY)
    assert api.deal("w", stage="won")["close_date"] == "2026-11-27"
    assert api.deal("l", stage="lost")["close_date"] == "2026-11-27"
    assert api.deal("w2", stage="won", close_date="2026-01-05")["close_date"] == "2026-01-05"
    assert api.deal("o", stage="new")["close_date"] is None


def test_new_deal_goes_to_top_of_its_column_without_stage_change(client, api):
    a = api.deal("a", stage="proposal")
    b = api.deal("b", stage="proposal")
    c = api.deal("c", stage="qualified")
    assert b["position"] < a["position"]
    assert c["position"] == rules.GAP
    assert client.get(f"/api/deals/{b['id']}/timeline").json()["total"] == 0


def test_expected_and_late(api, fixed_today):
    fixed_today(TODAY)
    d = api.deal("d", value_cents=12345, probability=33, close_date="2026-11-26")
    assert d["expected_cents"] == 4074 and d["is_late"] is True
    assert api.deal("d", close_date="2026-11-27")["is_late"] is False
    assert api.deal("d", stage="won", close_date="2026-01-01")["is_late"] is False


def test_contact_without_organization_is_fine(api):
    c = api.contact("J")
    d = api.deal("d", contact_id=c["id"])
    assert d["contact_name"] == "J" and d["organization_name"] is None


def test_patch_stage_change_writes_activity_probability_and_close_date(client, api, fixed_today):
    fixed_today(TODAY)
    d = api.deal("d", stage="proposal")
    r = client.patch(f"/api/deals/{d['id']}", json={"stage": "won"})
    body = r.json()
    assert (
        body["stage"] == "won" and body["probability"] == 100 and body["close_date"] == "2026-11-27"
    )
    items = client.get(f"/api/deals/{d['id']}/timeline").json()["items"]
    assert len(items) == 1
    assert (items[0]["type"], items[0]["from_stage"], items[0]["to_stage"]) == (
        "stage_change",
        "proposal",
        "won",
    )
    assert items[0]["occurred_at"].startswith("2026-11-27")
    assert items[0]["description"] is None and items[0]["deal_name"] == "d"


def test_patch_without_stage_change_writes_nothing(client, api):
    d = api.deal("d", stage="proposal", probability=60)
    r = client.patch(
        f"/api/deals/{d['id']}", json={"name": "e", "stage": "proposal", "value_cents": 5}
    )
    assert r.json()["probability"] == 60 and r.json()["name"] == "e"
    assert client.get(f"/api/deals/{d['id']}/timeline").json()["total"] == 0


def test_patch_same_probability_as_current_is_kept_on_stage_change(client, api):
    d = api.deal("d", stage="proposal", probability=50)
    r = client.patch(f"/api/deals/{d['id']}", json={"stage": "negotiation", "probability": 50})
    assert r.json()["probability"] == 50


def test_patch_keeps_a_past_close_date_set_while_closing(client, api, fixed_today):
    fixed_today(TODAY)
    d = api.deal("d", stage="proposal")
    r = client.patch(f"/api/deals/{d['id']}", json={"stage": "won", "close_date": "2026-11-20"})
    assert r.json()["close_date"] == "2026-11-20"


def test_patch_keeps_hand_set_probability_but_a_future_close_date_becomes_today(
    client, api, fixed_today
):
    fixed_today(TODAY)
    d = api.deal("d", stage="proposal")
    r = client.patch(
        f"/api/deals/{d['id']}",
        json={"stage": "lost", "probability": 5, "close_date": "2026-12-01"},
    )
    assert r.json()["probability"] == 5 and r.json()["close_date"] == TODAY.isoformat()


def test_patch_stage_change_puts_deal_at_top_of_new_column(client, api):
    a = api.deal("a", stage="qualified")
    d = api.deal("d", stage="new")
    r = client.patch(f"/api/deals/{d['id']}", json={"stage": "qualified"})
    assert r.json()["position"] < a["position"]


def test_leaving_won_keeps_close_date_and_resets_probability(client, api, fixed_today):
    fixed_today(TODAY)
    d = api.deal("d", stage="won", close_date="2026-11-01")
    r = client.patch(f"/api/deals/{d['id']}", json={"stage": "negotiation"}).json()
    assert r["probability"] == 75 and r["close_date"] == "2026-11-01"


def test_patch_links_and_clearing(client, api):
    org, c = api.org("O"), api.contact("C")
    d = api.deal("d")
    r = client.patch(
        f"/api/deals/{d['id']}", json={"organization_id": org["id"], "contact_id": c["id"]}
    ).json()
    assert (r["organization_name"], r["contact_name"]) == ("O", "C")
    r = client.patch(
        f"/api/deals/{d['id']}", json={"contact_id": None, "close_date": "2026-12-01"}
    ).json()
    assert (
        r["contact_id"] is None
        and r["organization_id"] == org["id"]
        and r["close_date"] == "2026-12-01"
    )
    assert client.patch(f"/api/deals/{d['id']}", json={"contact_id": 99}).status_code == 422
    for bad in ({"name": ""}, {"stage": None}, {"probability": None}, {"value_cents": -5}):
        assert client.patch(f"/api/deals/{d['id']}", json=bad).status_code == 422


def test_search_covers_name_organization_and_contact(api):
    org, c = api.org("Globex"), api.contact("Hank")
    api.deal("Alpha", organization_id=org["id"], contact_id=c["id"])
    api.deal("Beta")
    assert api.names("/api/deals?q=ALP") == ["Alpha"]
    assert api.names("/api/deals?q=lobe") == ["Alpha"]
    assert api.names("/api/deals?q=han") == ["Alpha"]
    assert api.names("/api/deals?q=%25") == []


def test_every_sort_both_ways_with_nulls_last(api):
    oa, ob = api.org("Aorg"), api.org("Borg")
    ca, cb = api.contact("Cora"), api.contact("Dan")
    api.deal(
        "A",
        organization_id=ob["id"],
        contact_id=cb["id"],
        stage="lost",
        value_cents=300,
        probability=0,
        close_date="2026-03-01",
    )
    api.deal(
        "B",
        organization_id=oa["id"],
        contact_id=ca["id"],
        stage="new",
        value_cents=100,
        probability=50,
        close_date="2026-01-01",
    )
    api.deal("C", stage="proposal", value_cents=200, probability=20)
    expected = {
        "name": (["A", "B", "C"], ["C", "B", "A"]),
        "organization": (["B", "A", "C"], ["A", "B", "C"]),
        "contact": (["B", "A", "C"], ["A", "B", "C"]),
        "stage": (["B", "C", "A"], ["A", "C", "B"]),
        "value": (["B", "C", "A"], ["A", "C", "B"]),
        "probability": (["A", "C", "B"], ["B", "C", "A"]),
        "close_date": (["B", "A", "C"], ["A", "B", "C"]),
    }
    for key, (asc, desc) in expected.items():
        assert api.names(f"/api/deals?sort={key}&dir=asc") == asc, key
        assert api.names(f"/api/deals?sort={key}&dir=desc") == desc, key
    assert api.names("/api/deals") == ["B", "A", "C"]
    assert api.c.get("/api/deals?sort=bad").status_code == 422


def test_stage_sort_is_pipeline_order_not_alphabetical(api):
    for s in ("lost", "won", "negotiation", "proposal", "qualified", "new"):
        api.deal(s, stage=s)
    assert api.names("/api/deals?sort=stage") == [
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
    ]


def test_paging_and_totals(client, api):
    for i in range(5):
        api.deal(f"D{i}", close_date=str(TODAY + timedelta(days=i)))
    body = client.get("/api/deals?page=2&page_size=2").json()
    assert [d["name"] for d in body["items"]] == ["D2", "D3"]
    assert body["total"] == 5


def test_missing_is_404(client):
    assert client.get("/api/deals/9").json() == {"detail": "Deal not found"}
    assert client.patch("/api/deals/9", json={}).status_code == 404
    assert client.delete("/api/deals/9").status_code == 404


def test_organization_and_contact_filters(api):
    a, b = api.org("A"), api.org("B")
    jo = api.contact("Jo", organization_id=a["id"])
    api.deal("D1", organization_id=a["id"], contact_id=jo["id"])
    api.deal("D2", organization_id=a["id"])
    api.deal("D3", organization_id=b["id"], contact_id=jo["id"])
    api.deal("D4")
    assert sorted(api.names(f"/api/deals?organization_id={a['id']}")) == ["D1", "D2"]
    assert sorted(api.names(f"/api/deals?contact_id={jo['id']}")) == ["D1", "D3"]
    assert api.names(f"/api/deals?organization_id={a['id']}&contact_id={jo['id']}") == ["D1"]


def test_list_filters_by_stage(client, api):
    api.deal("n")
    api.deal("w", stage="won")
    api.deal("l", stage="lost")
    assert api.names("/api/deals?stage=won") == ["w"]
    assert client.get("/api/deals?stage=won").json()["total"] == 1
    assert client.get("/api/deals?stage=bogus").status_code == 422
    org = api.org()
    api.deal("ow", stage="won", organization_id=org["id"])
    assert api.names(f"/api/deals?stage=won&organization_id={org['id']}") == ["ow"]
