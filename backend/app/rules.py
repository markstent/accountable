from collections.abc import Mapping, Sequence
from datetime import date, datetime

STAGES = ("new", "qualified", "proposal", "negotiation", "won", "lost")
OPEN_STAGES = STAGES[:4]
CLOSED_STAGES = STAGES[4:]
STAGE_LABELS = {s: s.capitalize() for s in STAGES}
USUAL_PROBABILITY = {"new": 10, "qualified": 25, "proposal": 50, "negotiation": 75, "won": 100, "lost": 0}

GAP = 1024.0


def today() -> date:
    return datetime.now().date()


def now() -> datetime:
    return datetime.now().replace(microsecond=0)


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    return stage in OPEN_STAGES and close_date is not None and close_date < today


def apply_stage_change(current: Mapping, changes: Mapping) -> tuple[dict, tuple[str, str] | None]:
    values = dict(changes)
    new_stage = changes.get("stage")
    if new_stage is None or new_stage == current["stage"]:
        return values, None
    if "probability" not in changes:
        values["probability"] = USUAL_PROBABILITY[new_stage]
    if new_stage in CLOSED_STAGES:
        # A past or present date changed in this same save is kept; anything else becomes today.
        picked = changes.get("close_date")
        kept = picked is not None and picked != current["close_date"] and picked <= today()
        if not kept:
            values["close_date"] = today()
    return values, (current["stage"], new_stage)


def position_between(above: float | None, below: float | None) -> float:
    if above is None and below is None:
        return GAP
    if above is None:
        return below - GAP
    if below is None:
        return above + GAP
    return (above + below) / 2


def too_close(above: float | None, below: float | None) -> bool:
    return above is not None and below is not None and below - above < 1e-6


def renumber(ids_in_order: Sequence[int]) -> dict[int, float]:
    return {id_: (i + 1) * GAP for i, id_ in enumerate(ids_in_order)}


def top_position(min_position: float | None) -> float:
    return position_between(None, min_position)
