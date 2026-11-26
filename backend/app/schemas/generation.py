from typing import List, Optional, Dict, Any
from pydantic import BaseModel

class GenerateDesignRequest(BaseModel):
    project_id: str
    prompt: Optional[str] = None
    style: Optional[str] = "modern_warm"
    objects: Optional[List[Dict[str, Any]]] = []

class GenerationResultResponse(BaseModel):
    id: str
    before_image_url: str
    after_image_url: str
    prompt_used: str
    created_at: str
