import os
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.api.routes_room import router as room_router
from app.api.routes_objects import router as objects_router
from app.api.routes_recommendations import router as recs_router
from app.api.routes_assistant import router as assistant_router
from app.api.routes_generate import router as generate_router

app = FastAPI(
    title="LumaSpace API",
    description="AI-Powered Interactive Interior Design Studio Backend",
    version=settings.VERSION,
)

# Enable CORS for frontend development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount storage directory for serving uploaded & generated assets
app.mount("/storage", StaticFiles(directory=str(settings.STORAGE_DIR)), name="storage")

# Include API routes
app.include_router(room_router, prefix=settings.API_V1_PREFIX)
app.include_router(objects_router, prefix=settings.API_V1_PREFIX)
app.include_router(recs_router, prefix=settings.API_V1_PREFIX)
app.include_router(assistant_router, prefix=settings.API_V1_PREFIX)
app.include_router(generate_router, prefix=settings.API_V1_PREFIX)

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "device": settings.DEVICE,
        "version": settings.VERSION,
    }

# If frontend build exists, serve it
frontend_dist = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if frontend_dist.exists():
    app.mount("/", StaticFiles(directory=str(frontend_dist), html=True), name="frontend")
