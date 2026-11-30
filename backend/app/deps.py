from collections.abc import Iterator

from fastapi import HTTPException, Request
from sqlalchemy import Connection, Table, select


def get_conn(request: Request) -> Iterator[Connection]:
    """One transaction per request. Use with Depends(get_conn, scope="function") so it
    commits before the response is sent; otherwise a client can read before the commit."""
    with request.app.state.engine.begin() as conn:
        yield conn


def require(conn: Connection, table: Table, id_: int, label: str, status: int = 404) -> None:
    if conn.execute(select(table.c.id).where(table.c.id == id_)).first() is None:
        raise HTTPException(status, f"{label} not found")
