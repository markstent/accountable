"""With 5,000 of each record, every screen's requests answer in well under a second."""

import time

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from bigdata import build

LIMIT = 0.5
SORTS = {
    "organizations": ["name", "industry", "website", "contacts", "open_deals"],
    "contacts": ["name", "organization", "job_title", "email", "phone", "status"],
    "deals": ["name", "organization", "contact", "stage", "value", "probability", "close_date"],
}
SEARCHES = {"organizations": "0042", "contacts": "person42", "deals": "project"}
timings: list[tuple[float, str]] = []


@pytest.fixture(scope="module")
def big(tmp_path_factory):
    path = tmp_path_factory.mktemp("big") / "big.db"
    mp = pytest.MonkeyPatch()
    mp.setenv("ACCOUNTABLE_DB", str(path))
    build(path)
    with TestClient(create_app(seed_if_new=False)) as c:
        yield c
    for took, url in sorted(timings, reverse=True)[:5]:
        print(f"{took * 1000:7.1f} ms  {url}")
    mp.undo()


def timed(c: TestClient, url: str) -> None:
    # The best of up to three tries, so a busy machine can't fail a request that is really fast.
    took = float("inf")
    for _ in range(3):
        start = time.perf_counter()
        r = c.get(url)
        took = min(took, time.perf_counter() - start)
        assert r.status_code == 200, f"{url}: {r.text}"
        if took < LIMIT:
            break
    timings.append((took, url))
    assert took < LIMIT, f"{url} took {took:.3f}s at best of three"


def urls():
    for kind, keys in SORTS.items():
        yield f"/api/{kind}"
        yield f"/api/{kind}?q={SEARCHES[kind]}"
        yield f"/api/{kind}?q=zzzz"
        for key in keys:
            for d in ("asc", "desc"):
                yield f"/api/{kind}?sort={key}&dir={d}"
                yield f"/api/{kind}?sort={key}&dir={d}&q={SEARCHES[kind]}&page=2"
    yield "/api/contacts?status=lead"
    yield "/api/contacts?status=customer&q=person"
    yield "/api/deals?page=100"
    # The linked lists on the busy record's page.
    yield "/api/contacts?organization_id=1&sort=name&page_size=200"
    yield "/api/deals?organization_id=1&page_size=200"
    yield "/api/deals?contact_id=1&page_size=200"
    for kind in SORTS:
        yield f"/api/{kind}/1"
        yield f"/api/{kind}/1/delete-impact"
        yield f"/api/{kind}/1/timeline"
        yield f"/api/{kind}/1/timeline?offset=50"
        yield f"/api/{kind}/2500"
        yield f"/api/{kind}/2500/timeline"
    yield "/api/pipeline"
    yield "/api/dashboard"
    yield "/api/lookups/organizations"
    yield "/api/lookups/organizations?q=org"
    yield "/api/lookups/contacts"
    yield "/api/lookups/contacts?q=person&organization_id=1"
    yield "/api/lookups/industries"


@pytest.mark.parametrize("url", list(urls()))
def test_fast(big, url):
    timed(big, url)

