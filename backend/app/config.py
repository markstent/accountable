import os
from pathlib import Path

DEFAULT_DB = Path(__file__).resolve().parents[1] / "data" / "accountable.db"


def db_path() -> Path:
    env = os.environ.get("ACCOUNTABLE_DB")
    return Path(env) if env else DEFAULT_DB
