def test_deleting_an_organization_keeps_contacts_and_deals(client, api):
    org = api.org("Acme")
    c = api.contact("Jo", organization_id=org["id"])
    d = api.deal("Big", organization_id=org["id"], contact_id=c["id"])
    api.activity("contacts", c["id"])
    assert client.get(f"/api/organizations/{org['id']}/delete-impact").json() == {
        "contacts": 1,
        "deals": 1,
    }
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404
    contact = client.get(f"/api/contacts/{c['id']}").json()
    assert contact["organization_id"] is None and contact["organization_name"] is None
    deal = client.get(f"/api/deals/{d['id']}").json()
    assert deal["organization_id"] is None and deal["contact_id"] == c["id"]
    assert client.get(f"/api/contacts/{c['id']}/timeline").json()["total"] == 1


def test_deleting_a_contact_keeps_deals_and_deletes_its_activities(client, api):
    c = api.contact("Jo")
    d = api.deal("Big", contact_id=c["id"])
    api.activity("contacts", c["id"], "on contact")
    api.activity("contacts", c["id"], "again")
    api.activity("deals", d["id"], "on deal")
    assert client.get(f"/api/contacts/{c['id']}/delete-impact").json() == {
        "deals": 1,
        "activities": 2,
    }
    assert client.delete(f"/api/contacts/{c['id']}").status_code == 204
    deal = client.get(f"/api/deals/{d['id']}").json()
    assert deal["contact_id"] is None and deal["contact_name"] is None
    assert client.get(f"/api/deals/{d['id']}/timeline").json()["total"] == 1


def test_deleting_a_deal_deletes_its_activities_only(client, api):
    c = api.contact("Jo")
    d = api.deal("Big", contact_id=c["id"])
    api.activity("deals", d["id"])
    api.activity("contacts", c["id"])
    client.patch(f"/api/deals/{d['id']}", json={"stage": "qualified"})
    assert client.get(f"/api/deals/{d['id']}/delete-impact").json() == {"activities": 2}
    assert client.delete(f"/api/deals/{d['id']}").status_code == 204
    assert client.get(f"/api/deals/{d['id']}").status_code == 404
    assert client.get(f"/api/contacts/{c['id']}/timeline").json()["total"] == 1
    assert client.get("/api/dashboard").json()["recent"][0]["contact_id"] == c["id"]
    assert len(client.get("/api/dashboard").json()["recent"]) == 1


def test_impact_counts_with_nothing_linked(client, api):
    assert client.get(f"/api/organizations/{api.org()['id']}/delete-impact").json() == {
        "contacts": 0,
        "deals": 0,
    }
    assert client.get(f"/api/contacts/{api.contact()['id']}/delete-impact").json() == {
        "deals": 0,
        "activities": 0,
    }
    assert client.get(f"/api/deals/{api.deal()['id']}/delete-impact").json() == {"activities": 0}


def test_impact_counts_every_deal_not_only_open(client, api):
    org = api.org("A")
    api.deal("o", organization_id=org["id"])
    api.deal("w", organization_id=org["id"], stage="won")
    assert client.get(f"/api/organizations/{org['id']}/delete-impact").json()["deals"] == 2


def test_impact_of_missing_is_404(client):
    for kind in ("organizations", "contacts", "deals"):
        assert client.get(f"/api/{kind}/9/delete-impact").status_code == 404
