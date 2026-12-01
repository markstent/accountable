from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Annotated, Literal

from fastapi import HTTPException, Query
from sqlalchemy import ColumnElement, Connection, Select, func, or_


@dataclass
class ListParams:
    q: str
    sort: str | None
    dir: str
    page: int
    page_size: int


def list_params(
    q: str = "",
    sort: str | None = None,
    dir: Literal["asc", "desc"] = "asc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=200)] = 50,
) -> ListParams:
    return ListParams(q, sort, dir, page, page_size)


def search_clause(columns: Sequence[ColumnElement], q: str) -> ColumnElement | None:
    q = q.strip()
    if not q:
        return None
    escaped = q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return or_(*(c.ilike(f"%{escaped}%", escape="\\") for c in columns))


def list_page(
    conn: Connection,
    base: Select,
    id_col: ColumnElement,
    params: ListParams,
    search: Sequence[ColumnElement],
    sorts: Mapping[str, ColumnElement],
    default_sort: str,
    extra: ColumnElement | None = None,
) -> tuple[list, int]:
    """base must use select_from explicitly so the count can reuse its joins."""
    key = params.sort or default_sort
    if key not in sorts:
        raise HTTPException(422, f"Unknown sort key: {key}")
    for cond in (search_clause(search, params.q), extra):
        if cond is not None:
            base = base.where(cond)
    total = conn.execute(base.with_only_columns(func.count())).scalar_one()
    expr = sorts[key]
    ordered = expr.desc() if params.dir == "desc" else expr.asc()
    stmt = (
        base.order_by(expr.is_(None), ordered, id_col)
        .limit(params.page_size)
        .offset((params.page - 1) * params.page_size)
    )
    return list(conn.execute(stmt).mappings()), total
