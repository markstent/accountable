from fastapi.routing import APIRoute

from app.deps import get_conn
from app.main import create_app


def conn_dependencies(dependant):
    for d in dependant.dependencies:
        if d.call is get_conn:
            yield d
        yield from conn_dependencies(d)


def api_routes(routes):
    # Included routers are nested (FastAPI wraps them), so walk down to the endpoints.
    for r in routes:
        if isinstance(r, APIRoute):
            yield r
        elif (sub := getattr(r, "original_router", None)) is not None:
            yield from api_routes(sub.routes)


def test_every_route_commits_before_responding():
    """With FastAPI's default "request" scope the transaction commits after the response
    is sent, so a client that saves and then reads at once can get a 404 (seen in e2e)."""
    routes = list(api_routes(create_app().routes))
    found = [(r.path, d.scope) for r in routes for d in conn_dependencies(r.dependant)]
    assert found, "no route uses get_conn"
    assert [f for f in found if f[1] != "function"] == []
