from fastapi import APIRouter, HTTPException
from app.schemas.generation import GenerateDesignRequest, GenerationResultResponse
from app.services.generation.image_generator import image_generator

router = APIRouter(prefix="/generate", tags=["Generation"])

@router.post("", response_model=GenerationResultResponse)
async def generate_design(req: GenerateDesignRequest):
    """
    Generates high-resolution finalized photorealistic room visualization
    combining room geometry conditioning, positioned objects, and lighting simulation.
    """
    try:
        result = image_generator.generate_final_design(
            project_id=req.project_id,
            prompt=req.prompt or "",
            style=req.style or "modern_warm",
            objects=req.objects or [],
        )
        return result
    except Exception as e:
        print(f"[Generate Error] {e}")
        raise HTTPException(status_code=500, detail=f"Generation failed: {str(e)}")
