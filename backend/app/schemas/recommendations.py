from typing import List, Optional, Dict
from pydantic import BaseModel

class ScoreBreakdown(BaseModel):
    fit: float  # F = 0.30
    accessibility: float  # A = 0.25
    collision: float  # C = 0.20
    visual_alignment: float  # V = 0.15
    aesthetic_balance: float  # B = 0.10

class PlacementRecommendationSchema(BaseModel):
    id: str
    object_id: Optional[str] = None
    x: float
    y: float
    scale: float = 1.0
    score: float
    breakdown: ScoreBreakdown
    reason: str
    snapped_surface: str = "floor"

class RecommendationRequest(BaseModel):
    project_id: str
    category: str
    width: float
    height: float
