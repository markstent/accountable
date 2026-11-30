from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI

from app import config
from app.db import make_engine, migrate
from app.routers import activities, contacts, dashboard, deals, lookups, organizations, pipeline
from app.seed import seed


def create_app(seed_if_new: bool = True) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        path = config.db_path()
        is_new = not path.exists()
        engine = make_engine(path)
        migrate(engine)
        if is_new and seed_if_new:
            with engine.begin() as conn:
                seed(conn)
        app.state.engine = engine
        yield
        engine.dispose()

    app = FastAPI(title="Accountable", lifespan=lifespan)
    api = APIRouter(prefix="/api")

    @api.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    for module in (organizations, contacts, deals, activities, pipeline, dashboard, lookups):
        api.include_router(module.router)
    app.include_router(api)
    return app
