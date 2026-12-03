from fastapi import APIRouter

from app.api.v1 import daily, dashboard, inbox, settings

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(dashboard.router)
api_router.include_router(settings.router)
api_router.include_router(daily.router)
api_router.include_router(inbox.router)
