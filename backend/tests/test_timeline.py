import pytest


def at(day: int, hour: int = 9) -> str:
    return f"2026-11-{day:02d}T{hour:02d}:00:00"


def descs(client, path: str, query: str = "") -> list[str]:
    r = client.get(f"{path}/timeline{query}")
    assert r.status_code == 200
    return [i["description"] for i in r.json()["items"]]


def test_deal_timeline_newest_first_with_stage_changes(client, api, fixed_today):
    from datetime import date

    d = api.deal("Big")
    api.activity("deals", d["id"], "old", occurred_at=at(1))
    api.activity("deals", d["id"], "new", occurred_at=at(20))
    api.activity("deals", d["id"], "same time later id", occurred_at=at(20))
    fixed_today(date(2026, 11, 10))
    client.patch(f"/api/deals/{d['id']}", json={"stage": "qualified"})
    assert descs(client, f"/api/deals/{d['id']}") == ["same time later id", "new", None, "old"]
    items = client.get(f"/api/deals/{d['id']}/timeline").json()["items"]
    assert items[2]["type"] == "stage_change" and items[2]["to_stage"] == "qualified"


def test_contact_timeline_has_own_and_its_deals(client, api):
    c, other = api.contact("Jo"), api.contact("Other")
    d = api.deal("Big", contact_id=c["id"])
    d2 = api.deal("Not theirs", contact_id=other["id"])
    api.activity("contacts", c["id"], "mine", occurred_at=at(3))
    api.activity("deals", d["id"], "deal note", occurred_at=at(5))
    api.activity("deals", d2["id"], "elsewhere", occurred_at=at(6))
    api.activity("contacts", other["id"], "other", occurred_at=at(7))
    client.patch(f"/api/deals/{d['id']}", json={"stage": "proposal"})
    got = client.get(f"/api/contacts/{c['id']}/timeline").json()
    assert got["total"] == 3 and not got["has_more"]
    assert sorted(i["description"] or "stage" for i in got["items"]) == [
        "deal note",
        "mine",
        "stage",
    ]
    assert descs(client, f"/api/contacts/{other['id']}") == ["other", "elsewhere"]


def test_organization_timeline_through_contacts_and_deals(client, api):
    org = api.org("Acme")
    c = api.contact("Jo", organization_id=org["id"])
    d = api.deal("Big", organization_id=org["id"])
    stranger = api.contact("Nobody")
    api.deal("Not theirs", contact_id=c["id"])
    api.activity("contacts", c["id"], "via contact", occurred_at=at(4))
    api.activity("deals", d["id"], "via deal", occurred_at=at(8))
    api.activity("contacts", stranger["id"], "unrelated", occurred_at=at(9))
    assert descs(client, f"/api/organizations/{org['id']}") == ["via deal", "via contact"]


def test_org_timeline_includes_stage_changes_of_its_deals(client, api):
    org = api.org("Acme")
    d = api.deal("Big", organization_id=org["id"])
    client.patch(f"/api/deals/{d['id']}", json={"stage": "won"})
    items = client.get(f"/api/organizations/{org['id']}/timeline").json()["items"]
    assert [i["type"] for i in items] == ["stage_change"]


def test_changing_a_deals_contact_moves_its_history(client, api):
    a, b = api.contact("A"), api.contact("B")
    d = api.deal("Big", contact_id=a["id"])
    api.activity("deals", d["id"], "history")
    assert descs(client, f"/api/contacts/{a['id']}") == ["history"]
    client.patch(f"/api/deals/{d['id']}", json={"contact_id": b["id"]})
    assert descs(client, f"/api/contacts/{a['id']}") == []
    assert descs(client, f"/api/contacts/{b['id']}") == ["history"]


def test_changing_a_deals_organization_moves_its_history(client, api):
    a, b = api.org("A"), api.org("B")
    d = api.deal("Big", organization_id=a["id"])
    api.activity("deals", d["id"], "history")
    client.patch(f"/api/deals/{d['id']}", json={"organization_id": b["id"]})
    assert descs(client, f"/api/organizations/{a['id']}") == []
    assert descs(client, f"/api/organizations/{b['id']}") == ["history"]


@pytest.mark.parametrize("kind", ["contacts", "deals"])
def test_paging_with_has_more(client, api, kind):
    parent = api.contact("Jo") if kind == "contacts" else api.deal("Big")
    for i in range(1, 8):
        api.activity(kind, parent["id"], f"n{i}", occurred_at=at(i))
    path = f"/api/{kind}/{parent['id']}/timeline"
    first = client.get(f"{path}?limit=3").json()
    assert [i["description"] for i in first["items"]] == ["n7", "n6", "n5"]
    assert first["total"] == 7 and first["has_more"] is True
    mid = client.get(f"{path}?offset=3&limit=3").json()
    assert [i["description"] for i in mid["items"]] == ["n4", "n3", "n2"] and mid[
        "has_more"
    ] is True
    end = client.get(f"{path}?offset=6&limit=3").json()
    assert [i["description"] for i in end["items"]] == ["n1"] and end["has_more"] is False
    assert client.get(f"{path}?offset=7").json() == {"items": [], "total": 7, "has_more": False}
    assert len(client.get(path).json()["items"]) == 7


def test_bad_params_and_missing_parents(client, api):
    d = api.deal("Big")
    assert client.get(f"/api/deals/{d['id']}/timeline?limit=0").status_code == 422
    assert client.get(f"/api/deals/{d['id']}/timeline?limit=201").status_code == 422
    assert client.get(f"/api/deals/{d['id']}/timeline?offset=-1").status_code == 422
    for kind in ("organizations", "contacts", "deals"):
        assert client.get(f"/api/{kind}/99/timeline").status_code == 404
