from typing import Optional, Dict, Any
from pydantic import BaseModel

class AssistantActionSchema(BaseModel):
    id: str
    type: str  # update_light, move_object, remove_object, suggest_wall_color, add_furniture
    title: str
    description: str
    payload: Dict[str, Any]
    status: str = "pending"

class AssistantChatRequest(BaseModel):
    project_id: str
    message: str
    context: Optional[Dict[str, Any]] = None

class AssistantChatResponse(BaseModel):
    reply: str
    action: Optional[AssistantActionSchema] = None
