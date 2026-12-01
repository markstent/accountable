from datetime import date

import pytest

TODAY = date(2026, 11, 27)


def test_log_on_a_contact_and_on_a_deal(api, fixed_today):
    fixed_today(TODAY)
    c = api.contact("Jo")
    d = api.deal("Big")
    a = api.activity("contacts", c["id"], "  Rang them  ", type="call")
    assert a["contact_id"] == c["id"] and a["contact_name"] == "Jo"
    assert a["deal_id"] is None and a["deal_name"] is None
    assert a["description"] == "Rang them" and a["type"] == "call"
    assert a["occurred_at"] == "2026-11-27T12:00:00" and a["done"] is False
    assert a["follow_up_date"] is None and a["is_overdue"] is False
    assert a["from_stage"] is None and a["to_stage"] is None
    b = api.activity(
        "deals",
        d["id"],
        type="email",
        occurred_at="2026-11-01T09:30:00",
        follow_up_date="2026-12-01",
    )
    assert b["deal_id"] == d["id"] and b["deal_name"] == "Big" and b["contact_id"] is None
    assert b["occurred_at"] == "2026-11-01T09:30:00" and b["follow_up_date"] == "2026-12-01"


@pytest.mark.parametrize(
    "body",
    [
        {"type": "note"},
        {"type": "note", "description": ""},
        {"type": "note", "description": "   "},
        {"description": "x"},
        {"type": "stage_change", "description": "x"},
        {"type": "tweet", "description": "x"},
        {"type": "note", "description": "x", "follow_up_date": "tomorrow"},
    ],
)
def test_log_validation(client, api, body):
    c = api.contact("Jo")
    assert client.post(f"/api/contacts/{c['id']}/activities", json=body).status_code == 422


def test_parent_must_exist(client):
    body = {"type": "note", "description": "x"}
    assert client.post("/api/contacts/9/activities", json=body).json() == {
        "detail": "Contact not found"
    }
    assert client.post("/api/deals/9/activities", json=body).json() == {"detail": "Deal not found"}


def test_exactly_one_parent(api):
    c, d = api.contact("Jo"), api.deal("Big")
    for a in (api.activity("contacts", c["id"]), api.activity("deals", d["id"])):
        assert (a["contact_id"] is None) != (a["deal_id"] is None)


def test_edit_done_undone_and_clear_follow_up(client, api, fixed_today):
    fixed_today(TODAY)
    c = api.contact("Jo")
    a = api.activity("contacts", c["id"], follow_up_date="2026-11-20")
    assert a["is_overdue"] is True
    url = f"/api/activities/{a['id']}"
    r = client.patch(url, json={"done": True}).json()
    assert r["done"] is True and r["is_overdue"] is False and r["description"] == "Hello"
    r = client.patch(url, json={"done": False}).json()
    assert r["done"] is False and r["is_overdue"] is True
    r = client.patch(
        url,
        json={
            "type": "call",
            "description": " New ",
            "occurred_at": "2026-11-02T08:00:00",
            "follow_up_date": None,
        },
    ).json()
    assert (r["type"], r["description"], r["occurred_at"], r["follow_up_date"]) == (
        "call",
        "New",
        "2026-11-02T08:00:00",
        None,
    )
    assert r["is_overdue"] is False
    for bad in (
        {"description": ""},
        {"type": "stage_change"},
        {"done": None},
        {"occurred_at": None},
    ):
        assert client.patch(url, json=bad).status_code == 422


def test_delete(client, api):
    a = api.activity("contacts", api.contact("Jo")["id"])
    assert client.delete(f"/api/activities/{a['id']}").status_code == 204
    assert client.delete(f"/api/activities/{a['id']}").status_code == 404
    assert client.patch(f"/api/activities/{a['id']}", json={"done": True}).json() == {
        "detail": "Activity not found"
    }


def test_stage_changes_cannot_be_edited_or_deleted(client, api):
    d = api.deal("Big")
    client.patch(f"/api/deals/{d['id']}", json={"stage": "proposal"})
    sc = client.get(f"/api/deals/{d['id']}/timeline").json()["items"][0]
    assert sc["type"] == "stage_change"
    msg = {"detail": "Stage changes can't be edited or deleted on their own"}
    r = client.patch(f"/api/activities/{sc['id']}", json={"description": "x"})
    assert r.status_code == 400 and r.json() == msg
    r = client.delete(f"/api/activities/{sc['id']}")
    assert r.status_code == 400 and r.json() == msg
    assert client.get(f"/api/deals/{d['id']}/timeline").json()["total"] == 1
