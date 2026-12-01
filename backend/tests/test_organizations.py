import pytest


def test_create_with_only_a_name(api):
    org = api.org("Acme")
    assert org["name"] == "Acme"
    assert org["website"] is None and org["industry"] is None and org["notes"] is None
    assert org["contact_count"] == 0 and org["open_deal_count"] == 0
    assert org["created_at"] and org["updated_at"]


def test_names_are_trimmed_and_required(client, api):
    assert api.org("  Acme  ")["name"] == "Acme"
    assert api.org("X", industry="   ")["industry"] is None
    for body in ({}, {"name": ""}, {"name": "   "}):
        assert client.post("/api/organizations", json=body).status_code == 422
    org = api.org("Y")
    for name in ("", "  ", None):
        assert (
            client.patch(f"/api/organizations/{org['id']}", json={"name": name}).status_code == 422
        )


@pytest.mark.parametrize(
    "site", ["example.com", "www.example.com", "https://example.com/path", " example.com "]
)
def test_website_accepts_web_addresses(api, site):
    assert api.org("A", website=site)["website"] == site.strip()


@pytest.mark.parametrize("site", ["not a site", "http://", "example", "a@b"])
def test_website_rejects_other_text(client, site):
    r = client.post("/api/organizations", json={"name": "A", "website": site})
    assert r.status_code == 422


def test_search_ignores_case_matches_inside_and_is_literal(api):
    api.org("Northwind Logistics", industry="Freight")
    api.org("100% Pure", website="pure.com")
    api.org("Under_score")
    api.org("Underscore")
    assert api.names("/api/organizations?q=NORTH") == ["Northwind Logistics"]
    assert api.names("/api/organizations?q=wind%20log") == ["Northwind Logistics"]
    assert api.names("/api/organizations?q=freight") == ["Northwind Logistics"]
    assert api.names("/api/organizations?q=PURE.COM") == ["100% Pure"]
    assert api.names("/api/organizations?q=%25") == ["100% Pure"]
    assert api.names("/api/organizations?q=_") == ["Under_score"]
    assert api.names("/api/organizations?q=%5C") == []
    assert len(api.names("/api/organizations?q=%20")) == 4
    assert len(api.names("/api/organizations")) == 4


def test_every_sort_both_ways_with_nulls_last(api):
    a = api.org("A", industry="Zed")
    b = api.org("B", website="b.com")
    c = api.org("C", industry="Alpha", website="c.com")
    api.contact("c1", organization_id=a["id"])
    api.contact("c2", organization_id=a["id"])
    api.contact("c3", organization_id=c["id"])
    api.deal("d1", organization_id=a["id"])
    api.deal("d2", organization_id=b["id"])
    api.deal("d3", organization_id=b["id"], stage="proposal")
    api.deal("d4", organization_id=c["id"], stage="won")
    expected = {
        "name": (["A", "B", "C"], ["C", "B", "A"]),
        "industry": (["C", "A", "B"], ["A", "C", "B"]),
        "website": (["B", "C", "A"], ["C", "B", "A"]),
        "contacts": (["B", "C", "A"], ["A", "C", "B"]),
        "open_deals": (["C", "A", "B"], ["B", "A", "C"]),
    }
    for key, (asc, desc) in expected.items():
        assert api.names(f"/api/organizations?sort={key}&dir=asc") == asc, key
        assert api.names(f"/api/organizations?sort={key}&dir=desc") == desc, key


def test_bad_list_params(client):
    assert client.get("/api/organizations?sort=nope").status_code == 422
    assert client.get("/api/organizations?dir=up").status_code == 422
    assert client.get("/api/organizations?page=0").status_code == 422
    assert client.get("/api/organizations?page_size=0").status_code == 422
    assert client.get("/api/organizations?page_size=201").status_code == 422


def test_paging_and_totals(client, api):
    for i in range(7):
        api.org(f"Org {i}")
    body = client.get("/api/organizations?page=2&page_size=3").json()
    assert [o["name"] for o in body["items"]] == ["Org 3", "Org 4", "Org 5"]
    assert (body["total"], body["page"], body["page_size"]) == (7, 2, 3)
    last = client.get("/api/organizations?page=3&page_size=3").json()
    assert len(last["items"]) == 1
    assert client.get("/api/organizations?page=9&page_size=3").json()["items"] == []
    assert client.get("/api/organizations?q=org%201").json()["total"] == 1
    assert client.get("/api/organizations").json()["page_size"] == 50


def test_counts_only_open_deals(api):
    org = api.org("A")
    api.contact("c", organization_id=org["id"])
    api.deal("open", organization_id=org["id"], stage="negotiation")
    api.deal("won", organization_id=org["id"], stage="won")
    api.deal("lost", organization_id=org["id"], stage="lost")
    got = api.c.get(f"/api/organizations/{org['id']}").json()
    assert (got["contact_count"], got["open_deal_count"]) == (1, 1)


def test_patch_is_partial_and_stamps_updated_at(client, api, fixed_today):
    from datetime import date

    fixed_today(date(2026, 1, 1))
    org = api.org("A", industry="Retail", website="a.com")
    fixed_today(date(2026, 2, 1))
    r = client.patch(f"/api/organizations/{org['id']}", json={"industry": "  ", "notes": " hi "})
    assert r.status_code == 200
    body = r.json()
    assert body["industry"] is None and body["notes"] == "hi"
    assert body["name"] == "A" and body["website"] == "a.com"
    assert body["updated_at"] > body["created_at"]
    assert (
        client.patch(f"/api/organizations/{org['id']}", json={"website": "bad site"}).status_code
        == 422
    )


def test_missing_is_404(client):
    assert client.get("/api/organizations/99").json() == {"detail": "Organization not found"}
    assert client.patch("/api/organizations/99", json={}).status_code == 404
    assert client.delete("/api/organizations/99").status_code == 404
