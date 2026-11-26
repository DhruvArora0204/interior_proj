import json
from typing import List
from fastapi import APIRouter, HTTPException

from app.core.config import settings
from app.schemas.recommendations import RecommendationRequest, PlacementRecommendationSchema
from app.services.recommendations.heuristic_engine import placement_engine

router = APIRouter(prefix="/recommendations", tags=["Recommendations"])

@router.post("", response_model=List[PlacementRecommendationSchema])
async def get_placement_recommendations(req: RecommendationRequest):
    """
    Computes top furniture placement positions using heuristic scoring function:
    S = 0.30F + 0.25A + 0.20C + 0.15V + 0.10B
    """
    cache_path = settings.STORAGE_DIR / f"{req.project_id}_analysis.json"
    if not cache_path.exists():
        # Fallback empty analysis if user uploaded asset before analysis
        room_analysis = {"width": 1200, "height": 800, "horizon_y": 360, "objects": []}
    else:
        with open(cache_path, "r") as f:
            room_analysis = json.load(f)

    recs = placement_engine.compute_recommendations(
        room_analysis=room_analysis,
        category=req.category,
        obj_w=req.width,
        obj_h=req.height,
    )

    return recs
