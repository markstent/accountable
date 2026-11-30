from alembic import context

from app import config as app_config
from app import tables
from app.db import make_engine

config = context.config


def run(connection) -> None:
    context.configure(
        connection=connection,
        target_metadata=tables.metadata,
        render_as_batch=True,
    )
    with context.begin_transaction():
        context.run_migrations()


connection = config.attributes.get("connection")
if connection is not None:
    run(connection)
else:
    with make_engine(app_config.db_path()).begin() as connection:
        run(connection)
