import os
import time
import json
from pathlib import Path
from typing import Dict, Any, List
import cv2
import numpy as np

from app.core.config import settings
from app.services.cv.segmentation import segmenter, ADE20K_SURFACE_MAP
from app.services.cv.depth import depth_estimator
from app.services.cv.edges import extract_edges_and_perspective

class SpatialAnalyzer:
    def analyze_room(self, project_id: str, image_filename: str) -> Dict[str, Any]:
        """
        Coordinates full room spatial analysis:
        1. Semantic Segmentation
        2. Depth Estimation
        3. Edge & Perspective Estimation
        4. Surface Composite Mask generation
        5. Caches results in storage
        """
        start_time = time.time()
        image_path = str(settings.UPLOADS_DIR / image_filename)

        img = cv2.imread(image_path)
        if img is None:
            raise FileNotFoundError(f"Room image not found at: {image_path}")
        h, w = img.shape[:2]

        # 1. Edge & Perspective
        edge_filename = f"{project_id}_edges.png"
        edge_path = str(settings.STORAGE_DIR / edge_filename)
        edge_map, vanishing_point, horizon_y = extract_edges_and_perspective(image_path, edge_path)

        # 2. Depth Map
        depth_filename = f"{project_id}_depth.png"
        depth_path = str(settings.DEPTH_DIR / depth_filename)
        depth_norm = depth_estimator.estimate_depth(image_path, depth_path)

        # 3. Semantic Segmentation
        seg_map, surfaces = segmenter.segment(image_path)

        # 4. Generate Photoshop-Style Semantic Mask Composite & Object Polygons
        composite_mask = np.zeros((h, w, 4), dtype=np.uint8)
        detected_objects = []

        # Color the surface composite mask
        for s in surfaces:
            cls_id = s.get("class_id")
            if cls_id is not None:
                mask = (seg_map == cls_id)
                hex_col = s["color"].lstrip("#")
                r, g, b = tuple(int(hex_col[i : i + 2], 16) for i in (0, 2, 4))
                composite_mask[mask] = [b, g, r, 160]

        # Cohesive semantic object definitions for Photoshop-style masking
        OBJECT_GROUP_MAPPINGS = [
            {
                "label": "Bed & Bedding",
                "classes": [7, 39, 57, 81, 131],
                "category": "furniture",
                "color": "#8B5CF6",
                "surface": "floor",
                "min_area_pct": 0.012,
            },
            {
                "label": "Wardrobe / Cabinet",
                "classes": [10, 30, 35, 42, 65],
                "category": "furniture",
                "color": "#3B82F6",
                "surface": "floor",
                "min_area_pct": 0.010,
            },
            {
                "label": "Door",
                "classes": [14],
                "category": "door",
                "color": "#F59E0B",
                "surface": "wall",
                "min_area_pct": 0.006,
            },
            {
                "label": "Window",
                "classes": [8],
                "category": "window",
                "color": "#06B6D4",
                "surface": "wall",
                "min_area_pct": 0.006,
            },
            {
                "label": "Sofa / Couch",
                "classes": [24],
                "category": "furniture",
                "color": "#A78BFA",
                "surface": "floor",
                "min_area_pct": 0.010,
            },
            {
                "label": "Table",
                "classes": [15, 33],
                "category": "furniture",
                "color": "#6366F1",
                "surface": "floor",
                "min_area_pct": 0.006,
            },
            {
                "label": "Chair",
                "classes": [19],
                "category": "furniture",
                "color": "#EC4899",
                "surface": "floor",
                "min_area_pct": 0.004,
            },
            {
                "label": "Rug / Carpet",
                "classes": [28],
                "category": "furniture",
                "color": "#10B981",
                "surface": "floor",
                "min_area_pct": 0.015,
            },
            {
                "label": "Light Fixture",
                "classes": [36],
                "category": "light",
                "color": "#FBBF24",
                "surface": "ceiling",
                "min_area_pct": 0.002,
            },
        ]

        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (11, 11))
        total_pixels = float(w * h)

        for grp in OBJECT_GROUP_MAPPINGS:
            grp_mask = np.isin(seg_map, grp["classes"]).astype(np.uint8)
            if not np.any(grp_mask):
                continue

            # Morphological close bridges fine texture gaps (e.g. bed seams, towels on sheets)
            clean_mask = cv2.morphologyEx(grp_mask, cv2.MORPH_CLOSE, kernel)
            raw_contours, _ = cv2.findContours(clean_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

            valid_contours = []
            for cnt in raw_contours:
                area = cv2.contourArea(cnt)
                area_pct = area / total_pixels
                if area_pct >= grp["min_area_pct"]:
                    valid_contours.append((cnt, area, area_pct))
            valid_contours.sort(key=lambda item: item[1], reverse=True)

            for rank, (cnt, area, area_pct) in enumerate(valid_contours):
                # Exact polygon contour simplified with Douglas-Peucker algorithm
                approx = cv2.approxPolyDP(cnt, epsilon=1.8, closed=True)
                pts = [[round(float(p[0][0]), 1), round(float(p[0][1]), 1)] for p in approx]

                # Bounding box
                x, y, cw, ch = cv2.boundingRect(cnt)

                # Center of mass
                M = cv2.moments(cnt)
                if M["m00"] > 0:
                    cx = round(float(M["m10"] / M["m00"]), 1)
                    cy = round(float(M["m01"] / M["m00"]), 1)
                else:
                    cx = round(float(x + cw / 2), 1)
                    cy = round(float(y + ch / 2), 1)

                # Median depth
                obj_depth = float(np.median(depth_norm[y : y + ch, x : x + cw]))

                if len(valid_contours) == 1 or grp["label"] in ["Bed & Bedding"]:
                    label_text = grp["label"]
                else:
                    label_text = f"{grp['label']} {rank + 1}"

                detected_objects.append({
                    "id": f"det_{grp['category']}_{len(detected_objects) + 1}",
                    "label": label_text,
                    "category": grp["category"],
                    "color": grp["color"],
                    "bbox": [float(x), float(y), float(cw), float(ch)],
                    "polygon": pts,
                    "center": [cx, cy],
                    "area_percentage": round(area_pct * 100, 1),
                    "confidence": 0.94,
                    "depth_estimate": round(obj_depth, 2),
                    "surface": grp["surface"],
                })

        composite_filename = f"{project_id}_surfaces.png"
        composite_path = str(settings.MASKS_DIR / composite_filename)
        cv2.imwrite(composite_path, composite_mask)

        # 5. Generate high-precision isolated wall alpha mask for real-time paint & wallpaper rendering
        wall_binary = np.isin(seg_map, [0, 1]).astype(np.uint8) * 255
        wall_blurred = cv2.GaussianBlur(wall_binary, (3, 3), 0)
        wall_mask_rgba = np.zeros((h, w, 4), dtype=np.uint8)
        wall_mask_rgba[:, :, :3] = 255
        wall_mask_rgba[:, :, 3] = wall_blurred

        wall_mask_filename = f"{project_id}_wall_mask.png"
        wall_mask_path = str(settings.MASKS_DIR / wall_mask_filename)
        cv2.imwrite(wall_mask_path, wall_mask_rgba)

        elapsed_ms = (time.time() - start_time) * 1000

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
        }

        # Cache metadata
        cache_path = settings.STORAGE_DIR / f"{project_id}_analysis.json"
        with open(cache_path, "w") as f:
            json.dump(result, f, indent=2)

        return result

spatial_analyzer = SpatialAnalyzer()
