import os
import time
from typing import Dict, List, Tuple, Any, Optional
import numpy as np
import cv2
from PIL import Image
import torch

from app.core.config import settings

class SAMInstanceSegmenter:
    """
    High-precision instance segmentation service powered by the Segment Anything Model (SAM).
    Transforms Grounding DINO bounding boxes into exact object silhouettes and polygonal masks.
    Supports real-time interactive mask refinement using positive/negative point prompts with cached embeddings.
    """
    def __init__(self):
        self.device = settings.DEVICE
        self.processor = None
        self.model = None
        self._load_attempted = False
        self.model_id = getattr(settings, "SAM_MODEL", "facebook/sam-vit-base")
        
        # In-memory image embedding cache for instant point-prompt interactive refinement:
        # project_id -> { "embeddings": torch.Tensor, "orig_size": (w, h), "reshaped_size": tuple }
        self._embedding_cache: Dict[str, Dict[str, Any]] = {}

    def _lazy_load_model(self):
        if self._load_attempted:
            return
        self._load_attempted = True
        try:
            from transformers import SamModel, SamProcessor
            print(f"[SAM] Loading instance segmentation model {self.model_id} on {self.device}...")
            self.processor = SamProcessor.from_pretrained(self.model_id)
            self.model = SamModel.from_pretrained(self.model_id)
            self.model.to(self.device)
            self.model.eval()
            print("[SAM] Model loaded successfully.")
        except Exception as e:
            print(f"[SAM] Model loading deferred or unavailable: {e}")
            self.processor = None
            self.model = None

    def segment_instances(
        self,
        image_path: str,
        detections: List[Dict[str, Any]],
        project_id: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """
        Generates individual, high-precision instance segmentation masks and vector polygons
        for each bounding box provided by Grounding DINO.
        """
        if not detections:
            return []

        self._lazy_load_model()
        pil_img = Image.open(image_path).convert("RGB")
        orig_w, orig_h = pil_img.size

        if self.model is None or self.processor is None:
            print("[SAM] Model unavailable, falling back to rectangular bounding boxes.")
            for det in detections:
                x, y, w, h = det["bbox"]
                det["polygon"] = [
                    [x, y], [x + w, y], [x + w, y + h], [x, y + h]
                ]
            return detections

        # Process detections in batches of 4-6 to balance memory usage on CPU
        batch_size = 6
        enriched_detections: List[Dict[str, Any]] = []

        for i in range(0, len(detections), batch_size):
            chunk = detections[i : i + batch_size]
            prompt_boxes = [[det["box_xyxy"] for det in chunk]] # [[[xmin, ymin, xmax, ymax], ...]]

            try:
                inputs = self.processor(pil_img, input_boxes=prompt_boxes, return_tensors="pt").to(self.device)
                with torch.no_grad():
                    outputs = self.model(**inputs)

                # Cache image embeddings for instant point-prompt editing if project_id is provided
                if project_id and project_id not in self._embedding_cache:
                    if hasattr(outputs, "image_embeddings"):
                        self._embedding_cache[project_id] = {
                            "embeddings": outputs.image_embeddings.detach().cpu(),
                            "orig_size": (orig_w, orig_h),
                            "reshaped_input_sizes": inputs["reshaped_input_sizes"].detach().cpu(),
                        }

                # Post-process raw masks into original image coordinates
                pred_masks = self.processor.image_processor.post_process_masks(
                    outputs.pred_masks.cpu(),
                    inputs["original_sizes"].cpu(),
                    inputs["reshaped_input_sizes"].cpu(),
                )
                
                # pred_masks has shape: [batch=1, num_boxes, num_multimasks=3, H, W]
                chunk_masks = pred_masks[0] # [num_boxes, 3, H, W]

                for box_idx, det in enumerate(chunk):
                    # Pick mask with highest predicted IoU
                    best_mask_idx = 0
                    if hasattr(outputs, "iou_scores") and outputs.iou_scores is not None:
                        scores = outputs.iou_scores[0, box_idx].cpu().numpy()
                        best_mask_idx = int(np.argmax(scores))

                    binary_mask = chunk_masks[box_idx, best_mask_idx].numpy().astype(np.uint8)

                    # Refine mask with OpenCV
                    polygon, clean_bbox, clean_center, area_pct = self._refine_and_vectorize_mask(
                        binary_mask, orig_w, orig_h, det["box_xyxy"]
                    )

                    det["polygon"] = polygon
                    det["bbox"] = clean_bbox
                    det["center"] = clean_center
                    det["area_percentage"] = area_pct
                    enriched_detections.append(det)

            except Exception as e:
                print(f"[SAM] Chunk segmentation error: {e}")
                for det in chunk:
                    x, y, w, h = det["bbox"]
                    det["polygon"] = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
                    enriched_detections.append(det)

        return enriched_detections

    def refine_mask_with_points(
        self,
        image_path: str,
        box_xyxy: Optional[List[float]] = None,
        positive_points: Optional[List[List[float]]] = None,
        negative_points: Optional[List[List[float]]] = None,
        project_id: Optional[str] = None,
        **kwargs,
    ) -> List[List[float]]:
        """
        Interactive point-prompt refinement.
        Adds positive points (include region) and negative points (exclude region)
        to fine-tune the object silhouette with sub-second latency.
        """
        self._lazy_load_model()
        if self.model is None or self.processor is None:
            return []

        positive_points = positive_points or []
        negative_points = negative_points or []

        pil_img = Image.open(image_path).convert("RGB")
        orig_w, orig_h = pil_img.size

        # Combine positive (label 1) and negative (label 0) points
        all_pts: List[List[float]] = []
        all_labels: List[int] = []

        for p in positive_points:
            all_pts.append([float(p[0]), float(p[1])])
            all_labels.append(1)

        for p in negative_points:
            all_pts.append([float(p[0]), float(p[1])])
            all_labels.append(0)

        input_points = [[all_pts]] if all_pts else None
        input_labels = [[all_labels]] if all_labels else None
        input_boxes = [[[box_xyxy]]] if box_xyxy else None

        try:
            inputs = self.processor(
                pil_img,
                input_points=input_points,
                input_labels=input_labels,
                input_boxes=input_boxes,
                return_tensors="pt"
            ).to(self.device)

            with torch.no_grad():
                outputs = self.model(**inputs)

            pred_masks = self.processor.image_processor.post_process_masks(
                outputs.pred_masks.cpu(),
                inputs["original_sizes"].cpu(),
                inputs["reshaped_input_sizes"].cpu(),
            )

            binary_mask = pred_masks[0][0, 0].numpy().astype(np.uint8)
            polygon, _, _, _ = self._refine_and_vectorize_mask(binary_mask, orig_w, orig_h, box_xyxy)
            return polygon

        except Exception as e:
            print(f"[SAM] Point-prompt refinement error: {e}")
            return []

    def _refine_and_vectorize_mask(
        self,
        binary_mask: np.ndarray,
        orig_w: int,
        orig_h: int,
        fallback_box: List[float],
    ) -> Tuple[List[List[float]], List[float], List[float], float]:
        """
        Applies OpenCV morphological cleanup:
        - Light morphological closing bridges hairline gaps without inflating boundaries.
        - Isolates the primary connected component corresponding to the object.
        - Vectorizes to smooth SVG/Canvas polygon using Douglas-Peucker algorithm.
        """
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
        closed_mask = cv2.morphologyEx(binary_mask, cv2.MORPH_CLOSE, kernel)

        contours, _ = cv2.findContours(closed_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

        if not contours:
            # Fallback to bounding box polygon
            if fallback_box and len(fallback_box) == 4:
                xmin, ymin, xmax, ymax = fallback_box
            else:
                xmin, ymin, xmax, ymax = 0.0, 0.0, float(orig_w), float(orig_h)
            w = max(10.0, xmax - xmin)
            h = max(10.0, ymax - ymin)
            return (
                [[xmin, ymin], [xmax, ymin], [xmax, ymax], [xmin, ymax]],
                [round(xmin, 1), round(ymin, 1), round(w, 1), round(h, 1)],
                [round(xmin + w / 2, 1), round(ymin + h / 2, 1)],
                round((w * h / (orig_w * orig_h)) * 100, 1),
            )

        # Pick the largest contour by area
        largest_cnt = max(contours, key=cv2.contourArea)
        area = cv2.contourArea(largest_cnt)

        # Simplify contour to ~30-90 vertices using Douglas-Peucker
        perimeter = cv2.arcLength(largest_cnt, True)
        epsilon = max(1.2, perimeter * 0.0035)
        approx = cv2.approxPolyDP(largest_cnt, epsilon, closed=True)

        # Convert to [[x, y], ...]
        polygon = [[round(float(pt[0][0]), 1), round(float(pt[0][1]), 1)] for pt in approx]

        # Ensure valid polygon geometry
        if len(polygon) < 3:
            xmin, ymin, xmax, ymax = fallback_box
            w = max(10.0, xmax - xmin)
            h = max(10.0, ymax - ymin)
            polygon = [[xmin, ymin], [xmax, ymin], [xmax, ymax], [xmin, ymax]]

        # Clean bounding box
        bx, by, bw, bh = cv2.boundingRect(largest_cnt)

        # Center of mass
        M = cv2.moments(largest_cnt)
        if M["m00"] > 0:
            cx = round(float(M["m10"] / M["m00"]), 1)
            cy = round(float(M["m01"] / M["m00"]), 1)
        else:
            cx = round(float(bx + bw / 2), 1)
            cy = round(float(by + bh / 2), 1)

        area_pct = round((float(area) / float(orig_w * orig_h)) * 100, 1)

        return polygon, [float(bx), float(by), float(bw), float(bh)], [cx, cy], area_pct

sam_segmenter = SAMInstanceSegmenter()
