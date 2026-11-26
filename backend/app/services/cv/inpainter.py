import os
import uuid
from pathlib import Path
from typing import Dict, Any, List, Tuple
import cv2
import numpy as np

from app.core.config import settings

class InpainterService:
    def inpaint_polygon(
        self,
        image_path: str,
        polygon: List[List[float]],
        output_path: str,
    ) -> bool:
        """
        Removes an object from the photograph by inpainting the masked polygon region.
        Reconstructs the underlying floor, wall, and architectural background.
        """
        img = cv2.imread(image_path)
        if img is None:
            raise FileNotFoundError(f"Image not found at: {image_path}")
        h, w = img.shape[:2]

        # Convert polygon points to int32 numpy array
        pts = np.array(polygon, dtype=np.int32)
        if len(pts) < 3:
            raise ValueError("Polygon must contain at least 3 points")

        # 1. Create binary mask from polygon
        mask = np.zeros((h, w), dtype=np.uint8)
        cv2.fillPoly(mask, [pts], 255)

        # 2. Dilate mask slightly (5px) to eliminate boundary edge artifacts
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
        dilated_mask = cv2.dilate(mask, kernel, iterations=2)

        # 3. Multi-pass Inpainting (Telea + Navier-Stokes blend)
        # Pass 1: Telea fast marching method for edge structure
        inpaint_telea = cv2.inpaint(img, dilated_mask, inpaintRadius=7, flags=cv2.INPAINT_TELEA)

        # Pass 2: Navier-Stokes for smooth gradient field
        inpaint_ns = cv2.inpaint(img, dilated_mask, inpaintRadius=9, flags=cv2.INPAINT_NS)

        # Blend both for optimal structural edge alignment and smooth color transitions
        blended = cv2.addWeighted(inpaint_telea, 0.65, inpaint_ns, 0.35, 0)

        # Subtle bilateral filtering on inpainted region to eliminate grain noise while keeping edges
        smoothed = cv2.bilateralFilter(blended, d=9, sigmaColor=75, sigmaSpace=75)
        mask_3ch = cv2.merge([dilated_mask, dilated_mask, dilated_mask]) / 255.0
        final_result = (smoothed * mask_3ch + img * (1.0 - mask_3ch)).astype(np.uint8)

        # Save result
        cv2.imwrite(output_path, final_result)
        return True

    def extract_object_cutout(
        self,
        image_path: str,
        polygon: List[List[float]],
        output_path: str,
    ) -> Dict[str, Any]:
        """
        Extracts the masked object as a transparent PNG cutout with anti-aliased alpha borders.
        Allows the user to convert an existing photo object into an independent canvas layer.
        """
        img = cv2.imread(image_path)
        if img is None:
            raise FileNotFoundError(f"Image not found at: {image_path}")
        h, w = img.shape[:2]

        pts = np.array(polygon, dtype=np.int32)
        if len(pts) < 3:
            raise ValueError("Polygon must contain at least 3 points")

        # Compute bounding rectangle
        bx, by, bw, bh = cv2.boundingRect(pts)
        bx = max(0, bx)
        by = max(0, by)
        bw = min(w - bx, bw)
        bh = min(h - by, bh)

        # Full-size mask with anti-aliasing
        full_mask = np.zeros((h, w), dtype=np.uint8)
        cv2.fillPoly(full_mask, [pts], 255)
        feathered_mask = cv2.GaussianBlur(full_mask, (3, 3), 0)

        # Crop to bounding box
        crop_img = img[by : by + bh, bx : bx + bw]
        crop_alpha = feathered_mask[by : by + bh, bx : bx + bw]

        # Assemble RGBA
        b, g, r = cv2.split(crop_img)
        rgba = cv2.merge([b, g, r, crop_alpha])

        # Save transparent PNG
        cv2.imwrite(output_path, rgba)

        return {
            "x": int(bx),
            "y": int(by),
            "width": int(bw),
            "height": int(bh),
        }

inpainter = InpainterService()
