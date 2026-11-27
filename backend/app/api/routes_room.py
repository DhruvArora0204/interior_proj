import os
import uuid
import time
import json
from pathlib import Path
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, UploadFile, File, HTTPException
from PIL import Image
import cv2
import numpy as np

from app.core.config import settings
from app.schemas.room import (
    RoomAnalysisResponse,
    InpaintRequest,
    ExtractObjectRequest,
    UpdateMaskRequest,
    RefineMaskRequest,
)
from app.services.cv.spatial_analyzer import spatial_analyzer
from app.services.cv.inpainter import inpainter
from app.services.cv.sam_segmenter import sam_segmenter

router = APIRouter(prefix="/room", tags=["Room"])

@router.post("/upload")
async def upload_room_image(file: UploadFile = File(...)):
    """
    Upload room photograph in PNG, JPG, or JPEG format.
    Saves file to storage/uploads and returns project metadata.
    """
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file must be a valid image")

    project_id = f"proj_{uuid.uuid4().hex[:8]}"
    ext = Path(file.filename or "room.jpg").suffix.lower()
    if ext not in [".jpg", ".jpeg", ".png"]:
        ext = ".jpg"

    saved_filename = f"{project_id}_room{ext}"
    saved_path = settings.UPLOADS_DIR / saved_filename

    contents = await file.read()
    with open(saved_path, "wb") as f:
        f.write(contents)

    # Process and normalize image dimensions (preserve 100% aspect ratio, max 1920px for optimal canvas rendering)
    try:
        with Image.open(saved_path) as img:
            # Correct orientation from EXIF if needed
            try:
                from PIL import ImageOps
                img = ImageOps.exif_transpose(img)
            except Exception:
                pass

            orig_w, orig_h = img.size
            MAX_DIM = 1920
            if max(orig_w, orig_h) > MAX_DIM:
                scale = MAX_DIM / float(max(orig_w, orig_h))
                width = int(orig_w * scale)
                height = int(orig_h * scale)
                img = img.resize((width, height), Image.Resampling.LANCZOS)
                # Overwrite with normalized image at high quality
                img.save(saved_path, quality=95)
            else:
                width, height = orig_w, orig_h
                img.save(saved_path, quality=95)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid image file format: {e}")

    return {
        "projectId": project_id,
        "imageUrl": f"/storage/uploads/{saved_filename}",
        "width": width,
        "height": height,
    }

@router.post("/load-demo")
async def load_demo_room(demo_id: str = "living"):
    """
    Loads a preset high-resolution realistic room photograph for instant testing:
    - 'living': Modern Living Room (Hardwood floor, walls, large window, ceiling)
    - 'bedroom': Scandinavian Bedroom (Wood floor, back wall, nightstands)
    - 'dining': Contemporary Dining Space (Open layout, pendant chandelier)
    """
    filename_map = {
        "showcase": "demo_bedroom.jpg",
        "living": "demo_living_room.jpg",
        "bedroom": "demo_bedroom.jpg",
        "dining": "demo_dining.jpg",
    }
    source_filename = filename_map.get(demo_id, "demo_bedroom.jpg")
    source_path = settings.UPLOADS_DIR / source_filename
    if not source_path.exists():
        raise HTTPException(status_code=404, detail="Demo room image not found")

    project_id = f"proj_{uuid.uuid4().hex[:8]}"
    saved_filename = f"{project_id}_room.jpg"
    saved_path = settings.UPLOADS_DIR / saved_filename

    import shutil
    shutil.copy(str(source_path), str(saved_path))

    with Image.open(saved_path) as img:
        width, height = img.size

    return {
        "projectId": project_id,
        "imageUrl": f"/storage/uploads/{saved_filename}",
        "width": width,
        "height": height,
    }

@router.post("/analyze/{project_id}")
async def analyze_room(project_id: str):
    """
    Executes full 2.5D spatial analysis:
    - Semantic Segmentation (walls, floor, ceiling, windows, doors, furniture)
    - Monocular relative depth estimation
    - Edge detection & vanishing point
    - Caches analysis artifacts
    """
    # Find uploaded room image
    matches = list(settings.UPLOADS_DIR.glob(f"{project_id}_room.*"))
    if not matches:
        raise HTTPException(status_code=404, detail="Room photograph not found for this project ID")

    image_filename = matches[0].name
    try:
        analysis_result = spatial_analyzer.analyze_room(project_id, image_filename)
        return analysis_result
    except Exception as e:
        print(f"[Analyze Error] {e}")
        raise HTTPException(status_code=500, detail=f"Spatial analysis failed: {str(e)}")

def find_room_image(project_id: str) -> Path:
    """
    Robust resolver for room photograph on disk across various id formats,
    filenames, URLs, and demo prefixes.
    """
    if project_id:
        project_id = str(project_id).replace("analysis_", "").strip()
        # 1. Exact match {project_id}_room.*
        matches = list(settings.UPLOADS_DIR.glob(f"{project_id}_room.*"))
        if matches:
            return matches[0]

        # 2. Match without _room
        matches = list(settings.UPLOADS_DIR.glob(f"{project_id}.*"))
        if matches:
            return matches[0]

        # 3. If passed as a filename or path
        raw_name = Path(project_id).name
        if raw_name:
            direct_p = settings.UPLOADS_DIR / raw_name
            if direct_p.exists():
                return direct_p
            stem = Path(raw_name).stem.replace("_room", "")
            matches = list(settings.UPLOADS_DIR.glob(f"{stem}_room.*"))
            if matches:
                return matches[0]

        # 4. Search for clean hex identifier
        clean_id = project_id.replace("proj_", "").split(".")[0].split("_")[0]
        if clean_id and len(clean_id) >= 4:
            matches = list(settings.UPLOADS_DIR.glob(f"*{clean_id}*"))
            for m in matches:
                if m.suffix.lower() in [".jpg", ".jpeg", ".png"] and "depth" not in m.name and "mask" not in m.name and "cutout" not in m.name:
                    return m

    # 5. Fallback: most recently modified room image in uploads
    all_rooms = [
        p for p in settings.UPLOADS_DIR.glob("*_room.*")
        if p.suffix.lower() in [".jpg", ".jpeg", ".png"]
    ]
    if all_rooms:
        all_rooms.sort(key=lambda p: p.stat().st_mtime, reverse=True)
        return all_rooms[0]

    # 6. Fallback to demo images
    for demo_name in ["demo_bedroom.jpg", "demo_living_room.jpg", "demo_dining.jpg"]:
        p = settings.UPLOADS_DIR / demo_name
        if p.exists():
            return p

    raise HTTPException(status_code=404, detail="Room photograph not found")


def find_analysis_file(project_id: str, room_image_path: Path) -> Optional[Path]:
    """
    Resolves cached analysis JSON file for a given project or room image.
    """
    if project_id:
        project_id = str(project_id).replace("analysis_", "").strip()
        p = settings.STORAGE_DIR / f"{project_id}_analysis.json"
        if p.exists():
            return p
        clean_id = project_id.replace("proj_", "").split(".")[0].split("_")[0]
        if clean_id and len(clean_id) >= 4:
            matches = list(settings.STORAGE_DIR.glob(f"*{clean_id}*_analysis.json"))
            if matches:
                return matches[0]

    if room_image_path:
        stem = room_image_path.stem.replace("_room", "")
        p = settings.STORAGE_DIR / f"{stem}_analysis.json"
        if p.exists():
            return p

    # Fallback to most recent analysis file in storage
    all_analyses = list(settings.STORAGE_DIR.glob("*_analysis.json"))
    if all_analyses:
        all_analyses.sort(key=lambda p: p.stat().st_mtime, reverse=True)
        return all_analyses[0]

    return None


@router.post("/inpaint")
async def inpaint_object(req: InpaintRequest):
    """
    Inpaints and erases an object from the room photograph using the user's custom mask.
    Reconstructs the underlying floor, wall, and architectural geometry.
    """
    room_image_path_obj = find_room_image(req.projectId)
    room_image_path = str(room_image_path_obj)
    image_filename = room_image_path_obj.name
    actual_project_id = room_image_path_obj.stem.replace("_room", "")

    try:
        # Perform inpainting directly on room image
        inpainter.inpaint_polygon(room_image_path, req.polygon, room_image_path)

        # Update cached analysis JSON to immediately remove the erased object
        cache_path = find_analysis_file(req.projectId, room_image_path_obj)
        updated_analysis = None
        if cache_path and cache_path.exists():
            try:
                with open(cache_path, "r") as f:
                    updated_analysis = json.load(f)

                if req.objectId:
                    updated_analysis["objects"] = [
                        o for o in updated_analysis.get("objects", [])
                        if o.get("id") != req.objectId
                    ]

                with open(cache_path, "w") as f:
                    json.dump(updated_analysis, f, indent=2)
            except Exception as cache_err:
                print(f"[Inpaint cache update warning] {cache_err}")

        # If analysis was not cached, re-analyze
        if not updated_analysis:
            updated_analysis = spatial_analyzer.analyze_room(actual_project_id, image_filename)

        timestamp = int(time.time())
        return {
            "success": True,
            "imageUrl": f"/storage/uploads/{image_filename}?t={timestamp}",
            "analysis": updated_analysis,
        }
    except Exception as e:
        print(f"[Inpaint Error] {e}")
        raise HTTPException(status_code=500, detail=f"Inpainting failed: {str(e)}")


@router.post("/extract-object")
async def extract_object(req: ExtractObjectRequest):
    """
    Cuts out an object from the photograph into a transparent PNG with clean alpha borders.
    Returns the cutout URL and its natural canvas coordinates.
    """
    room_image_path_obj = find_room_image(req.projectId)
    room_image_path = str(room_image_path_obj)
    actual_project_id = room_image_path_obj.stem.replace("_room", "")

    cutout_id = uuid.uuid4().hex[:8]
    cutout_filename = f"cutout_{actual_project_id}_{cutout_id}.png"
    cutout_path = str(settings.UPLOADS_DIR / cutout_filename)

    try:
        dims = inpainter.extract_object_cutout(room_image_path, req.polygon, cutout_path)
        return {
            "success": True,
            "imageUrl": f"/storage/uploads/{cutout_filename}",
            "name": req.label or "Extracted Furniture",
            "category": req.category or "furniture",
            "x": dims["x"],
            "y": dims["y"],
            "width": dims["width"],
            "height": dims["height"],
        }
    except Exception as e:
        print(f"[Extract Object Error] {e}")
        raise HTTPException(status_code=500, detail=f"Cutout extraction failed: {str(e)}")


@router.post("/update-mask")
async def update_object_mask(req: UpdateMaskRequest):
    """
    Updates the polygon vertices of a detected object after user manual editing.
    Recomputes its bounding box, area percentage, and center of mass.
    """
    room_image_path_obj = find_room_image(req.projectId)
    cache_path = find_analysis_file(req.projectId, room_image_path_obj)
    if not cache_path or not cache_path.exists():
        raise HTTPException(status_code=404, detail="Analysis metadata not found")

    try:
        with open(cache_path, "r") as f:
            analysis = json.load(f)

        pts = np.array(req.polygon, dtype=np.int32)
        if len(pts) < 3:
            raise HTTPException(status_code=400, detail="Polygon must have at least 3 points")

        bx, by, bw, bh = cv2.boundingRect(pts)
        area = float(cv2.contourArea(pts))
        total_area = float(analysis.get("width", 1200) * analysis.get("height", 1200))
        area_pct = round((area / total_area) * 100, 1)

        M = cv2.moments(pts)
        if M["m00"] > 0:
            cx = round(float(M["m10"] / M["m00"]), 1)
            cy = round(float(M["m01"] / M["m00"]), 1)
        else:
            cx = round(float(bx + bw / 2), 1)
            cy = round(float(by + bh / 2), 1)

        # Update matching object in analysis
        found = False
        for obj in analysis.get("objects", []):
            if obj.get("id") == req.objectId:
                obj["polygon"] = req.polygon
                obj["bbox"] = [float(bx), float(by), float(bw), float(bh)]
                obj["center"] = [cx, cy]
                obj["area_percentage"] = area_pct
                found = True
                break

        if found:
            with open(cache_path, "w") as f:
                json.dump(analysis, f, indent=2)

        return analysis
    except Exception as e:
        print(f"[Update Mask Error] {e}")
        raise HTTPException(status_code=500, detail=f"Mask update failed: {str(e)}")


@router.post("/refine-mask")
async def refine_object_mask(req: RefineMaskRequest):
    """
    Interactively refines an object's instance mask using SAM with positive and negative point prompts.
    """
    room_image_path_obj = find_room_image(req.projectId)
    room_image_path = str(room_image_path_obj)
    cache_path = find_analysis_file(req.projectId, room_image_path_obj)

    # Box coordinates
    box_xyxy = None
    if req.box and len(req.box) == 4:
        b = req.box
        if b[2] > b[0] and b[3] > b[1] and b[2] > 50 and b[3] > 50:
            box_xyxy = [float(b[0]), float(b[1]), float(b[2]), float(b[3])]
        else:
            box_xyxy = [float(b[0]), float(b[1]), float(b[0] + b[2]), float(b[1] + b[3])]

    try:
        refined_polygon = sam_segmenter.refine_mask_with_points(
            image_path=room_image_path,
            box_xyxy=box_xyxy,
            positive_points=req.positivePoints,
            negative_points=req.negativePoints,
            project_id=req.projectId,
        )

        if not refined_polygon:
            raise HTTPException(status_code=400, detail="Could not refine mask with the provided points")

        pts = np.array(refined_polygon, dtype=np.int32)
        bx, by, bw, bh = cv2.boundingRect(pts)
        area = float(cv2.contourArea(pts))

        updated_object = None
        if cache_path and cache_path.exists() and req.objectId:
            try:
                with open(cache_path, "r") as f:
                    analysis = json.load(f)
                total_area = float(analysis.get("width", 1200) * analysis.get("height", 1200))
                area_pct = round((area / total_area) * 100, 1)

                M = cv2.moments(pts)
                cx = round(float(M["m10"] / M["m00"]), 1) if M["m00"] > 0 else round(float(bx + bw / 2), 1)
                cy = round(float(M["m01"] / M["m00"]), 1) if M["m00"] > 0 else round(float(by + bh / 2), 1)

                for obj in analysis.get("objects", []):
                    if obj.get("id") == req.objectId:
                        obj["polygon"] = refined_polygon
                        obj["bbox"] = [float(bx), float(by), float(bw), float(bh)]
                        obj["center"] = [cx, cy]
                        obj["area_percentage"] = area_pct
                        updated_object = obj
                        break

                with open(cache_path, "w") as f:
                    json.dump(analysis, f, indent=2)
            except Exception as e:
                print(f"[Refine Mask Cache Warning] {e}")

        return {
            "success": True,
            "polygon": refined_polygon,
            "bbox": [float(bx), float(by), float(bw), float(bh)],
            "object": updated_object,
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"[Refine Mask Error] {e}")
        raise HTTPException(status_code=500, detail=f"Mask refinement failed: {str(e)}")

