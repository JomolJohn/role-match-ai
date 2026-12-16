from fastapi import APIRouter

from app.api.v1.endpoints import (
    applications,
    assessments,
    auth,
    funnel,
    interviews,
    profile,
    users,
)

api_router = APIRouter(prefix="/v1")
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(profile.router)
api_router.include_router(applications.router)
api_router.include_router(interviews.router)
api_router.include_router(funnel.router)
api_router.include_router(assessments.router)
