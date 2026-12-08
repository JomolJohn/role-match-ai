from fastapi import APIRouter

from app.api.v1.endpoints import applications, funnel, interviews, profile

api_router = APIRouter(prefix="/v1")
api_router.include_router(profile.router)
api_router.include_router(applications.router)
api_router.include_router(interviews.router)
api_router.include_router(funnel.router)