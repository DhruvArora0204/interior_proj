from typing import List, Optional, Tuple, Dict, Any
from pydantic import BaseModel, Field

class SurfaceMaskSchema(BaseModel):
    id: str
    type: str  # wall, floor, ceiling, door, window, furniture, other
    label: str
    color: str
    mask_url: Optional[str] = None
    polygon: Optional[List[List[float]]] = None
    area_percentage: float = 0.0

class DetectedObjectSchema(BaseModel):
    id: str
    label: str
    category: str
    color: Optional[str] = "#8B5CF6"
    bbox: List[float]  # [x, y, width, height]
    polygon: Optional[List[List[float]]] = None  # Exact Photoshop-style silhouette vertices [[x, y], ...]
    center: Optional[List[float]] = None  # [cx, cy] center of mass for tag placement
    area_percentage: float = 0.0
    confidence: float
    depth_estimate: float = 0.5
    surface: str = "floor"

class RoomAnalysisResponse(BaseModel):
    id: str
    original_image_url: str
    width: int
    height: int
    depth_map_url: str
    edge_map_url: str
    surface_mask_composite_url: Optional[str] = None
    wall_mask_url: Optional[str] = None
    wallMaskUrl: Optional[str] = None
    surfaces: List[SurfaceMaskSchema] = []
    objects: List[DetectedObjectSchema] = []
    vanishing_point: Optional[Dict[str, float]] = None
    horizon_y: Optional[float] = None
    analysis_time_ms: float = 0.0

class InpaintRequest(BaseModel):
    projectId: str = Field(alias="project_id", default="")
    polygon: List[List[float]]
    objectId: Optional[str] = Field(alias="object_id", default=None)

    class Config:
        populate_by_name = True

class ExtractObjectRequest(BaseModel):
    projectId: str = Field(alias="project_id", default="")
    polygon: List[List[float]]
    label: Optional[str] = "Extracted Furniture"
    category: Optional[str] = "furniture"

    class Config:
        populate_by_name = True

class UpdateMaskRequest(BaseModel):
    projectId: str = Field(alias="project_id", default="")
    objectId: str = Field(alias="object_id", default="")
    polygon: List[List[float]]

    class Config:
        populate_by_name = True
