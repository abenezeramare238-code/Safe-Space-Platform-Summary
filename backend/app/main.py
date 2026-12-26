import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded
from sqlalchemy import text

from .config import get_settings
from .db import SessionLocal, engine
from .deps import limiter
from .routers import admin, ai, auth, partner, reports, ws
from .services import translations
from .services.addis import AddisClient

logging.basicConfig(level=logging.INFO)
# httpx logs full URLs at INFO, including signed audio links.
logging.getLogger("httpx").setLevel(logging.WARNING)

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.addis = AddisClient()
    translations.start(app.state.addis)
    yield
    translations.stop()
    await app.state.addis.close()
    await engine.dispose()


app = FastAPI(
    title="API", lifespan=lifespan,
    # The interactive docs describe what this system is for, so production hides them.
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None,
    openapi_url=None if settings.is_production else "/openapi.json",
)
app.state.limiter = limiter
app.add_middleware(
    CORSMiddleware, allow_origins=settings.cors_origins, allow_credentials=True,
    allow_methods=["*"], allow_headers=["Content-Type", "X-Requested-With"],
)


@app.exception_handler(RateLimitExceeded)
async def _too_many(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    return JSONResponse({"detail": "too_many_requests"}, status_code=429)


@app.exception_handler(RequestValidationError)
async def _invalid(request: Request, exc: RequestValidationError) -> JSONResponse:
    # FastAPI's default reply echoes the submitted values. Send back field names only.
    fields = sorted({".".join(str(p) for p in e["loc"][1:]) for e in exc.errors()})
    return JSONResponse({"detail": "invalid_input", "fields": fields}, status_code=422)


@app.middleware("http")
async def _headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("Cache-Control", "no-store")
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


@app.get("/health")
async def health() -> dict[str, str]:
    async with SessionLocal() as db:
        await db.execute(text("SELECT 1"))
    return {"status": "ok"}


for module in (auth, reports, ai, partner, admin, ws):
    app.include_router(module.router)
