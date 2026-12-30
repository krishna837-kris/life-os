from fastapi import APIRouter

from app.api.v1 import (
    daily,
    dashboard,
    goals,
    habits,
    health,
    inbox,
    journal,
    projects,
    reviews,
    settings,
    tasks,
)

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(dashboard.router)
api_router.include_router(settings.router)
api_router.include_router(daily.router)
api_router.include_router(inbox.router)
api_router.include_router(projects.router)
api_router.include_router(tasks.router)
api_router.include_router(habits.router)
api_router.include_router(goals.router)
api_router.include_router(journal.router)
api_router.include_router(health.router)
api_router.include_router(reviews.router)
