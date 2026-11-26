from typing import Optional
from pydantic import BaseModel

class ObjectClassificationResponse(BaseModel):
    category: str  # furniture, ceiling_light, spotlight, wall_light, floor_lamp, table_lamp, decorative, other
    name: str
    confidence: float
    image_url: str
