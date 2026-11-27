import os
import time
import json
from pathlib import Path
from typing import Dict, Any, List, Optional
import cv2
import numpy as np

from app.core.config import settings
from app.services.cv.segmentation import segmenter, ADE20K_SURFACE_MAP
from app.services.cv.depth import depth_estimator
from app.services.cv.edges import extract_edges_and_perspective
from app.services.cv.object_detector import grounding_dino
from app.services.cv.sam_segmenter import sam_segmenter
from app.services.cv.geometry_engine import geometry_engine
from app.services.cv.reconstruction_service import reconstruction_service

class SpatialAnalyzer:
    """
    LumaSpace V2 Spatial Analysis Pipeline.
    Coordinates:
    1. Edge & Vanishing Perspective Analysis (Canny + HoughLinesP)
    2. Monocular Metric/Disparity Depth Estimation (Depth Anything V2)
    3. Dense 3D Point Map, Camera Intrinsics & Surface Normal Vector Computation
    4. Macro Architectural Surface Segmentation (SegFormer ADE20K)
    5. 2.5D Room Reconstruction & RANSAC Plane Extraction (Open3D + Trimesh)
    6. Open-Vocabulary Interior Object Detection (Grounding DINO Tiny)
    7. High-Precision Instance Segmentation (SAM-vit-base)
    8. Scene Fusion & Mask Compositing
    """

    def analyze_room(self, project_id: str, image_filename: str) -> Dict[str, Any]:
        start_time = time.time()
        clean_filename = Path(image_filename.split("?")[0]).name
        image_path = str(settings.UPLOADS_DIR / clean_filename)

        img = cv2.imread(image_path)
        if img is None:
            raise FileNotFoundError(f"Room image not found at: {image_path}")
        h, w = img.shape[:2]

        print(f"[SpatialAnalyzer] Starting comprehensive V2 analysis for {project_id} ({w}x{h})...")

        # 1. Edge Detection & Perspective Vanishing Point
        edge_filename = f"{project_id}_edges.png"
        edge_path = str(settings.STORAGE_DIR / edge_filename)
        edge_map, vanishing_point, horizon_y = extract_edges_and_perspective(image_path, edge_path)

        # 2. Monocular Relative Depth
        depth_filename = f"{project_id}_depth.png"
        depth_path = str(settings.DEPTH_DIR / depth_filename)
        depth_norm = depth_estimator.estimate_depth(image_path, depth_path)

        # 3. Dense 3D Geometry (Point Map, Surface Normals, Camera Intrinsics)
        print("[SpatialAnalyzer] Computing dense 3D geometry and camera intrinsics...")
        geom_res = geometry_engine.compute_geometry(
            image_path=image_path,
            depth_norm=depth_norm,
            output_prefix=project_id,
            horizon_y=horizon_y,
        )
        points_3d = geom_res["points_3d"]
        normals = geom_res["normals"]
        camera = geom_res["camera"]

        # 4. Macro Architectural Semantic Segmentation (Walls, Floor, Ceiling)
        print("[SpatialAnalyzer] Segmenting architectural surfaces (SegFormer)...")
        seg_map, surfaces = segmenter.segment(image_path)

        # 5. 2.5D Reconstruction & Architectural Plane Extraction (RANSAC + GLB mesh)
        print("[SpatialAnalyzer] Running 2.5D RANSAC plane fitting & GLB mesh reconstruction...")
        try:
            recon_res = reconstruction_service.reconstruct_scene(
                project_id=project_id,
                image_path=image_path,
                points_3d=points_3d,
                normals=normals,
                seg_map=seg_map,
            )
            planes = recon_res.get("planes", [])
            mesh_glb_url = recon_res.get("mesh_glb_url")
            point_cloud_ply_url = recon_res.get("point_cloud_ply_url")
        except Exception as e:
            print(f"[SpatialAnalyzer] Reconstruction warning: {e}")
            planes = []
            mesh_glb_url = None
            point_cloud_ply_url = None

        # 6. Open-Vocabulary Object Detection (Grounding DINO)
        print("[SpatialAnalyzer] Running Grounding DINO open-vocabulary interior detection...")
        raw_detections = []
        try:
            raw_detections = grounding_dino.detect(image_path)
            print(f"[SpatialAnalyzer] Grounding DINO detected {len(raw_detections)} candidate objects.")
        except Exception as e:
            print(f"[SpatialAnalyzer] Grounding DINO warning: {e}")

        # 7. High-Precision SAM Instance Segmentation
        detected_objects: List[Dict[str, Any]] = []
        if raw_detections:
            print("[SpatialAnalyzer] Running SAM 2.1 precision polygon instance segmentation...")
            try:
                sam_instances = sam_segmenter.segment_instances(
                    image_path=image_path,
                    detections=raw_detections,
                    project_id=project_id,
                )
                for idx, inst in enumerate(sam_instances):
                    bx, by, bw, bh = inst["bbox"]
                    x1, y1 = max(0, int(bx)), max(0, int(by))
                    x2, y2 = min(w, int(bx + bw)), min(h, int(by + bh))

                    # Compute median depth for this object
                    if x2 > x1 and y2 > y1:
                        obj_depth = float(np.median(depth_norm[y1:y2, x1:x2]))
                    else:
                        obj_depth = 0.5

                    # Map supporting surface
                    cat = inst.get("category", "furniture")
                    surface_type = "floor"
                    if "light" in cat or "ceiling" in cat or "chandelier" in cat:
                        surface_type = "ceiling"
                    elif "wall" in cat or cat in ["door", "window", "painting", "mirror", "curtain"]:
                        surface_type = "wall"

                    detected_objects.append({
                        "id": f"det_{cat}_{idx + 1}",
                        "label": inst.get("label", f"Object {idx + 1}"),
                        "category": cat,
                        "color": inst.get("color", "#8B5CF6"),
                        "bbox": [float(bx), float(by), float(bw), float(bh)],
                        "polygon": inst.get("polygon", []),
                        "center": inst.get("center", [float(bx + bw / 2), float(by + bh / 2)]),
                        "area_percentage": inst.get("area_percentage", round((bw * bh / (w * h)) * 100, 1)),
                        "areaPercentage": inst.get("area_percentage", round((bw * bh / (w * h)) * 100, 1)),
                        "confidence": inst.get("confidence", 0.92),
                        "depth_estimate": round(obj_depth, 2),
                        "depthEstimate": round(obj_depth, 2),
                        "surface": surface_type,
                    })
            except Exception as sam_err:
                print(f"[SpatialAnalyzer] SAM segmentation error: {sam_err}")

        # Fallback to ADE20K semantic grouping if Grounding DINO found 0 objects
        if not detected_objects:
            print("[SpatialAnalyzer] Falling back to ADE20K semantic contours for object detection...")
            detected_objects = self._fallback_ade20k_objects(seg_map, depth_norm, w, h)

        # 8. Composite Surface Mask and Isolated Wall Alpha Mask
        composite_mask = np.zeros((h, w, 4), dtype=np.uint8)
        for s in surfaces:
            cls_id = s.get("class_id")
            if cls_id is not None:
                mask = (seg_map == cls_id)
                hex_col = s["color"].lstrip("#")
                r, g, b = tuple(int(hex_col[i : i + 2], 16) for i in (0, 2, 4))
                composite_mask[mask] = [b, g, r, 160]

        composite_filename = f"{project_id}_surfaces.png"
        composite_path = str(settings.MASKS_DIR / composite_filename)
        cv2.imwrite(composite_path, composite_mask)

        # High-precision isolated wall alpha mask
        wall_binary = np.isin(seg_map, [0, 1]).astype(np.uint8) * 255
        wall_blurred = cv2.GaussianBlur(wall_binary, (3, 3), 0)
        wall_mask_rgba = np.zeros((h, w, 4), dtype=np.uint8)
        wall_mask_rgba[:, :, :3] = 255
        wall_mask_rgba[:, :, 3] = wall_blurred

        wall_mask_filename = f"{project_id}_wall_mask.png"
        wall_mask_path = str(settings.MASKS_DIR / wall_mask_filename)
        cv2.imwrite(wall_mask_path, wall_mask_rgba)

        elapsed_ms = (time.time() - start_time) * 1000
        print(f"[SpatialAnalyzer] Analysis completed in {round(elapsed_ms, 1)}ms with {len(detected_objects)} objects, {len(planes)} planes.")

        result = {
            "id": project_id,
            "original_image_url": f"/storage/uploads/{image_filename}",
            "originalImageUrl": f"/storage/uploads/{image_filename}",
            "width": w,
            "height": h,
            "depth_map_url": f"/storage/depth/{depth_filename}",
            "depthMapUrl": f"/storage/depth/{depth_filename}",
            "edge_map_url": f"/storage/{edge_filename}",
            "edgeMapUrl": f"/storage/{edge_filename}",
            "surface_mask_composite_url": f"/storage/masks/{composite_filename}",
            "surfaceMaskCompositeUrl": f"/storage/masks/{composite_filename}",
            "wall_mask_url": f"/storage/masks/{wall_mask_filename}",
            "wallMaskUrl": f"/storage/masks/{wall_mask_filename}",
            "surfaces": surfaces,
            "objects": detected_objects,
            "vanishing_point": vanishing_point,
            "vanishingPoint": vanishing_point,
            "horizon_y": horizon_y,
            "horizonY": horizon_y,
            "analysis_time_ms": round(elapsed_ms, 1),
            "analysisTimeMs": round(elapsed_ms, 1),
            
            # 2.5D & 3D Spatial Attributes
            "camera": camera,
            "normal_map_url": geom_res.get("normal_map_url"),
            "normalMapUrl": geom_res.get("normal_map_url"),
            "mesh_glb_url": mesh_glb_url,
            "meshGlbUrl": mesh_glb_url,
            "point_cloud_ply_url": point_cloud_ply_url,
            "pointCloudPlyUrl": point_cloud_ply_url,
            "planes": planes,
            "geometry_npy_url": geom_res.get("geometry_npy_url"),
            "geometryNpyUrl": geom_res.get("geometry_npy_url"),
        }

        # Cache metadata to disk
        cache_path = settings.STORAGE_DIR / f"{project_id}_analysis.json"
        with open(cache_path, "w") as f:
            json.dump(result, f, indent=2)

        return result

    def _fallback_ade20k_objects(
        self, seg_map: np.ndarray, depth_norm: np.ndarray, w: int, h: int
    ) -> List[Dict[str, Any]]:
        """Fallback semantic object extraction from ADE20K classes."""
        OBJECT_GROUP_MAPPINGS = [
            {"label": "Bed & Bedding", "classes": [7, 39, 57, 81, 131], "category": "furniture", "color": "#8B5CF6", "surface": "floor", "min_area_pct": 0.012},
            {"label": "Wardrobe / Cabinet", "classes": [10, 30, 35, 42, 65], "category": "furniture", "color": "#3B82F6", "surface": "floor", "min_area_pct": 0.010},
            {"label": "Door", "classes": [14], "category": "door", "color": "#F59E0B", "surface": "wall", "min_area_pct": 0.006},
            {"label": "Window", "classes": [8], "category": "window", "color": "#06B6D4", "surface": "wall", "min_area_pct": 0.006},
            {"label": "Sofa / Couch", "classes": [24], "category": "furniture", "color": "#A78BFA", "surface": "floor", "min_area_pct": 0.010},
            {"label": "Table", "classes": [15, 33], "category": "furniture", "color": "#6366F1", "surface": "floor", "min_area_pct": 0.006},
            {"label": "Chair", "classes": [19], "category": "furniture", "color": "#EC4899", "surface": "floor", "min_area_pct": 0.004},
            {"label": "Rug / Carpet", "classes": [28], "category": "furniture", "color": "#10B981", "surface": "floor", "min_area_pct": 0.015},
            {"label": "Light Fixture", "classes": [36], "category": "light", "color": "#FBBF24", "surface": "ceiling", "min_area_pct": 0.002},
        ]

        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (11, 11))
        total_pixels = float(w * h)
        fallback_objects = []

        for grp in OBJECT_GROUP_MAPPINGS:
            grp_mask = np.isin(seg_map, grp["classes"]).astype(np.uint8)
            if not np.any(grp_mask):
                continue

            clean_mask = cv2.morphologyEx(grp_mask, cv2.MORPH_CLOSE, kernel)
            raw_contours, _ = cv2.findContours(clean_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

            for cnt in raw_contours:
                area = cv2.contourArea(cnt)
                area_pct = area / total_pixels
                if area_pct < grp["min_area_pct"]:
                    continue

                approx = cv2.approxPolyDP(cnt, epsilon=1.8, closed=True)
                pts = [[round(float(p[0][0]), 1), round(float(p[0][1]), 1)] for p in approx]
                x, y, cw, ch = cv2.boundingRect(cnt)

                M = cv2.moments(cnt)
                cx = round(float(M["m10"] / M["m00"]), 1) if M["m00"] > 0 else round(float(x + cw / 2), 1)
                cy = round(float(M["m01"] / M["m00"]), 1) if M["m00"] > 0 else round(float(y + ch / 2), 1)

                obj_depth = float(np.median(depth_norm[y : y + ch, x : x + cw]))

                fallback_objects.append({
                    "id": f"det_{grp['category']}_{len(fallback_objects) + 1}",
                    "label": grp["label"],
                    "category": grp["category"],
                    "color": grp["color"],
                    "bbox": [float(x), float(y), float(cw), float(ch)],
                    "polygon": pts,
                    "center": [cx, cy],
                    "area_percentage": round(area_pct * 100, 1),
                    "areaPercentage": round(area_pct * 100, 1),
                    "confidence": 0.94,
                    "depth_estimate": round(obj_depth, 2),
                    "depthEstimate": round(obj_depth, 2),
                    "surface": grp["surface"],
                })

        return fallback_objects

spatial_analyzer = SpatialAnalyzer()
