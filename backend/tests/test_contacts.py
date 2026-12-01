import pytest


def test_create_with_only_a_name(api):
    c = api.contact("Jo")
    assert c["status"] == "lead"
    assert c["email"] is None and c["organization_id"] is None and c["organization_name"] is None
    assert c["deal_count"] == 0


def test_names_trimmed_and_required(client, api):
    assert api.contact("  Jo  ")["name"] == "Jo"
    for body in ({}, {"name": " "}):
        assert client.post("/api/contacts", json=body).status_code == 422


@pytest.mark.parametrize("email", ["a", "a@b", "a b@c.com", "@b.com", "a@.com x"])
def test_email_checked(client, email):
    assert client.post("/api/contacts", json={"name": "J", "email": email}).status_code == 422


def test_email_phone_optional_and_blank_is_null(api):
    c = api.contact("J", email="a@b.co", phone="  ", job_title="")
    assert c["email"] == "a@b.co" and c["phone"] is None and c["job_title"] is None


def test_status_must_be_known(client):
    assert client.post("/api/contacts", json={"name": "J", "status": "vip"}).status_code == 422


def test_organization_must_exist(client, api):
    r = client.post("/api/contacts", json={"name": "J", "organization_id": 99})
    assert r.status_code == 422 and r.json() == {"detail": "Organization not found"}
    c = api.contact("J")
    r = client.patch(f"/api/contacts/{c['id']}", json={"organization_id": 99})
    assert r.status_code == 422


def test_organization_name_and_unlinking(client, api):
    org = api.org("Acme")
    c = api.contact("J", organization_id=org["id"])
    assert c["organization_name"] == "Acme"
    r = client.patch(f"/api/contacts/{c['id']}", json={"organization_id": None})
    assert r.json()["organization_id"] is None and r.json()["organization_name"] is None
    assert api.names("/api/contacts") == ["J"]


def test_search_covers_all_listed_text(api):
    org = api.org("Globex")
    api.contact(
        "Ann", email="ann@x.com", phone="555-1234", job_title="CFO", organization_id=org["id"]
    )
    api.contact("Bob")
    for q in ("ANN", "x.com", "555-12", "cf", "glob"):
        assert api.names(f"/api/contacts?q={q}") == ["Ann"], q
    assert api.names("/api/contacts?q=%25") == []
    assert api.names("/api/contacts?q=_") == []


def test_every_sort_both_ways_with_nulls_last(api):
    org_a, org_b = api.org("Aorg"), api.org("Borg")
    api.contact(
        "A",
        email="z@z.com",
        phone="1",
        job_title="Boss",
        organization_id=org_b["id"],
        status="customer",
    )
    api.contact("B", email="a@a.com", organization_id=org_a["id"], status="lead")
    api.contact("C", job_title="Aide", phone="2", status="qualified")
    expected = {
        "name": (["A", "B", "C"], ["C", "B", "A"]),
        "organization": (["B", "A", "C"], ["A", "B", "C"]),
        "job_title": (["C", "A", "B"], ["A", "C", "B"]),
        "email": (["B", "A", "C"], ["A", "B", "C"]),
        "phone": (["A", "C", "B"], ["C", "A", "B"]),
        "status": (["A", "B", "C"], ["C", "B", "A"]),
    }
    for key, (asc, desc) in expected.items():
        assert api.names(f"/api/contacts?sort={key}&dir=asc") == asc, key
        assert api.names(f"/api/contacts?sort={key}&dir=desc") == desc, key
    assert api.c.get("/api/contacts?sort=bad").status_code == 422


def test_paging(client, api):
    for i in range(5):
        api.contact(f"C{i}")
    body = client.get("/api/contacts?page=2&page_size=2").json()
    assert [c["name"] for c in body["items"]] == ["C2", "C3"]
    assert body["total"] == 5


def test_status_filter_and_counts_ignore_the_filter_but_not_the_search(client, api):
    api.contact("Ann lead", status="lead")
    api.contact("Ann lead 2")
    api.contact("Ann qual", status="qualified")
    api.contact("Bob customer", status="customer")
    body = client.get("/api/contacts").json()
    assert body["status_counts"] == {"all": 4, "lead": 2, "qualified": 1, "customer": 1}
    body = client.get("/api/contacts?status=lead").json()
    assert body["total"] == 2 and all(c["status"] == "lead" for c in body["items"])
    assert body["status_counts"] == {"all": 4, "lead": 2, "qualified": 1, "customer": 1}
    body = client.get("/api/contacts?status=customer&q=ann").json()
    assert body["total"] == 0
    assert body["status_counts"] == {"all": 3, "lead": 2, "qualified": 1, "customer": 0}
    assert client.get("/api/contacts?status=vip").status_code == 422


def test_deal_count_and_patch_partial(client, api):
    c = api.contact("J", email="j@x.com")
    api.deal("d1", contact_id=c["id"])
    api.deal("d2", contact_id=c["id"], stage="won")
    r = client.patch(f"/api/contacts/{c['id']}", json={"job_title": "CEO"})
    body = r.json()
    assert body["deal_count"] == 2 and body["email"] == "j@x.com" and body["job_title"] == "CEO"
    assert client.patch(f"/api/contacts/{c['id']}", json={"status": None}).status_code == 422


def test_missing_is_404(client):
    assert client.get("/api/contacts/9").json() == {"detail": "Contact not found"}
    assert client.patch("/api/contacts/9", json={}).status_code == 404
    assert client.delete("/api/contacts/9").status_code == 404


def test_organization_filter(api):
    a, b = api.org("A"), api.org("B")
    api.contact("In A", organization_id=a["id"])
    api.contact("In B", organization_id=b["id"])
    api.contact("None")
    assert api.names(f"/api/contacts?organization_id={a['id']}") == ["In A"]
    assert api.names(f"/api/contacts?organization_id={a['id']}&status=customer") == []


def test_status_counts_respect_organization_filter(client, api):
    org = api.org()
    api.contact("In lead", organization_id=org["id"])
    api.contact("In customer", organization_id=org["id"], status="customer")
    api.contact("Out lead")
    body = client.get(f"/api/contacts?organization_id={org['id']}&status=lead").json()
    assert body["total"] == 1
    assert body["status_counts"] == {"all": 2, "lead": 1, "qualified": 0, "customer": 1}
