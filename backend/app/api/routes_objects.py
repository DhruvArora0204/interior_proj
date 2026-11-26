import os
import uuid
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, HTTPException

from app.core.config import settings
from app.schemas.objects import ObjectClassificationResponse
from app.services.classification.clip_classifier import classifier

router = APIRouter(prefix="/objects", tags=["Objects"])

@router.post("/classify", response_model=ObjectClassificationResponse)
async def classify_object(file: UploadFile = File(...)):
    """
    Upload transparent PNG object.
    Automatically classifies into:
    furniture, ceiling_light, spotlight, wall_light, floor_lamp, table_lamp, decorative, or other.
    """
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file must be an image")

    obj_id = f"obj_{uuid.uuid4().hex[:8]}"
    ext = Path(file.filename or "object.png").suffix.lower()
    saved_filename = f"{obj_id}{ext}"
    saved_path = settings.UPLOADS_DIR / saved_filename

    contents = await file.read()
    with open(saved_path, "wb") as f:
        f.write(contents)

    classification = classifier.classify(str(saved_path), file.filename or "")

    return {
        "category": classification["category"],
        "name": classification["name"],
        "confidence": classification["confidence"],
        "image_url": f"/storage/uploads/{saved_filename}",
    }
