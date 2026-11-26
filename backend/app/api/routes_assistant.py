from fastapi import APIRouter
from app.schemas.assistant import AssistantChatRequest, AssistantChatResponse
from app.services.assistant.llm_service import assistant_service

router = APIRouter(prefix="/assistant", tags=["AI Assistant"])

@router.post("/chat", response_model=AssistantChatResponse)
async def chat_with_assistant(req: AssistantChatRequest):
    """
    Context-aware multimodal interior design consultation.
    Returns natural language recommendations and structured JSON actions for the editor.
    """
    res = assistant_service.chat(message=req.message, context=req.context)
    return res
