from typing import List, Optional, Tuple, Dict, Any
from pydantic import BaseModel, Field

class SurfaceMaskSchema(BaseModel):
    id: str
    type: str  # wall, floor, ceiling, door, window, furniture, other
    label: str
    color: str
    mask_url: Optional[str] = None
    maskUrl: Optional[str] = None
    polygon: Optional[List[List[float]]] = None
    area_percentage: float = 0.0
    areaPercentage: Optional[float] = 0.0
    plane_equation: Optional[List[float]] = None
    normal: Optional[List[float]] = None
    centroid_3d: Optional[List[float]] = None

class DetectedObjectSchema(BaseModel):
    id: str
    label: str
    category: str
    color: Optional[str] = "#8B5CF6"
    bbox: List[float]  # [x, y, width, height]
    polygon: Optional[List[List[float]]] = None  # Exact Photoshop-style silhouette vertices [[x, y], ...]
    center: Optional[List[float]] = None  # [cx, cy] center of mass for tag placement
    area_percentage: float = 0.0
    areaPercentage: Optional[float] = 0.0
    confidence: float
    depth_estimate: float = 0.5
    depthEstimate: Optional[float] = 0.5
    surface: str = "floor"

class CameraIntrinsicsSchema(BaseModel):
    fx: float
    fy: float
    cx: float
    cy: float
    vfov_deg: float
    aspect_ratio: float

class ArchitecturalPlaneSchema(BaseModel):
    id: str
    type: str  # floor, ceiling, wall
    label: str
    color: str
    plane_equation: List[float]  # [a, b, c, d]
    normal: List[float]  # [nx, ny, nz]
    centroid_3d: List[float]  # [X, Y, Z]
    confidence: float
    sub_type: Optional[str] = None  # left_wall, right_wall, back_wall

class RoomAnalysisResponse(BaseModel):
    id: str
    original_image_url: str
    originalImageUrl: Optional[str] = None
    width: int
    height: int
    depth_map_url: str
    depthMapUrl: Optional[str] = None
    edge_map_url: str
    edgeMapUrl: Optional[str] = None
    surface_mask_composite_url: Optional[str] = None
    surfaceMaskCompositeUrl: Optional[str] = None
    wall_mask_url: Optional[str] = None
    wallMaskUrl: Optional[str] = None
    surfaces: List[SurfaceMaskSchema] = []
    objects: List[DetectedObjectSchema] = []
    vanishing_point: Optional[Dict[str, float]] = None
    vanishingPoint: Optional[Dict[str, float]] = None
    horizon_y: Optional[float] = None
    horizonY: Optional[float] = None
    analysis_time_ms: float = 0.0
    analysisTimeMs: Optional[float] = 0.0
    
    # 2.5D & 3D Spatial Attributes
    camera: Optional[Dict[str, Any]] = None
    normal_map_url: Optional[str] = None
    normalMapUrl: Optional[str] = None
    mesh_glb_url: Optional[str] = None
    meshGlbUrl: Optional[str] = None
    point_cloud_ply_url: Optional[str] = None
    pointCloudPlyUrl: Optional[str] = None
    planes: List[Dict[str, Any]] = []
    geometry_npy_url: Optional[str] = None
    geometryNpyUrl: Optional[str] = None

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

class RefineMaskRequest(BaseModel):
    projectId: str = Field(alias="project_id", default="")
    objectId: Optional[str] = Field(alias="object_id", default=None)
    box: Optional[List[float]] = None  # [x, y, w, h] or [xmin, ymin, xmax, ymax]
    positivePoints: List[List[float]] = []  # [[x, y], ...]
    negativePoints: List[List[float]] = []  # [[x, y], ...]

    class Config:
        populate_by_name = True
