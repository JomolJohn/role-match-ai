from fastapi import FastAPI
from sqlmodel import Session, select, text

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.database import engine

app = FastAPI(
    title=settings.PROJECT_NAME,
    root_path="/api",
)

app.include_router(api_router)


@app.get("/health")
def health_check():
    with Session(engine) as session:
        session.exec(text("SELECT 1"))
    return {"status": "ok", "service": "role-match-ai-backend"}
