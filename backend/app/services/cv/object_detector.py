import os
import time
from typing import Dict, List, Tuple, Any, Optional
import numpy as np
from PIL import Image
import torch
import torchvision

from app.core.config import settings

# Structured Interior Detection Vocabulary Groups
INTERIOR_VOCABULARY_GROUPS = [
    {
        "group": "furniture",
        "text": "a bed. a nightstand. a sofa. a couch. an armchair. a chair. a coffee table. a dining table. a wardrobe. a cabinet. a bookshelf. a desk.",
    },
    {
        "group": "lighting",
        "text": "a chandelier. a pendant light. a ceiling light. a wall lamp. a floor lamp. a table lamp. a spotlight.",
    },
    {
        "group": "architectural",
        "text": "a door. a window. a window frame. a door frame.",
    },
    {
        "group": "decor",
        "text": "a rug. a carpet. a curtain. a mirror. a painting. a indoor plant. a television.",
    },
]

# Normalization mapping from raw Grounding DINO text labels to canonical categories, surfaces, and colors
LABEL_NORMALIZATION: Dict[str, Dict[str, Any]] = {
    # Furniture
    "bed": {"label": "Bed & Bedding", "category": "furniture", "surface": "floor", "color": "#8B5CF6"},
    "sofa": {"label": "Sofa / Couch", "category": "furniture", "surface": "floor", "color": "#A78BFA"},
    "couch": {"label": "Sofa / Couch", "category": "furniture", "surface": "floor", "color": "#A78BFA"},
    "armchair": {"label": "Armchair", "category": "furniture", "surface": "floor", "color": "#EC4899"},
    "chair": {"label": "Chair", "category": "furniture", "surface": "floor", "color": "#F43F5E"},
    "nightstand": {"label": "Nightstand", "category": "furniture", "surface": "floor", "color": "#6366F1"},
    "coffee table": {"label": "Coffee Table", "category": "furniture", "surface": "floor", "color": "#6366F1"},
    "dining table": {"label": "Dining Table", "category": "furniture", "surface": "floor", "color": "#4F46E5"},
    "table": {"label": "Table", "category": "furniture", "surface": "floor", "color": "#6366F1"},
    "wardrobe": {"label": "Wardrobe / Closet", "category": "furniture", "surface": "floor", "color": "#2563EB"},
    "cabinet": {"label": "Cabinet", "category": "furniture", "surface": "floor", "color": "#3B82F6"},
    "bookshelf": {"label": "Bookshelf", "category": "furniture", "surface": "floor", "color": "#1D4ED8"},
    "desk": {"label": "Work Desk", "category": "furniture", "surface": "floor", "color": "#4338CA"},
    
    # Lighting
    "chandelier": {"label": "Pendant Chandelier", "category": "ceiling_light", "surface": "ceiling", "color": "#FBBF24"},
    "pendant light": {"label": "Pendant Light", "category": "ceiling_light", "surface": "ceiling", "color": "#FBBF24"},
    "ceiling light": {"label": "Ceiling Light", "category": "ceiling_light", "surface": "ceiling", "color": "#F59E0B"},
    "spotlight": {"label": "Spotlight", "category": "spotlight", "surface": "ceiling", "color": "#D97706"},
    "wall lamp": {"label": "Wall Sconce", "category": "wall_light", "surface": "wall", "color": "#FBBF24"},
    "floor lamp": {"label": "Floor Lamp", "category": "floor_lamp", "surface": "floor", "color": "#F59E0B"},
    "table lamp": {"label": "Table Lamp", "category": "table_lamp", "surface": "floor", "color": "#FBBF24"},
    
    # Architectural
    "door": {"label": "Door", "category": "door", "surface": "wall", "color": "#F59E0B"},
    "door frame": {"label": "Door Frame", "category": "door", "surface": "wall", "color": "#F59E0B"},
    "window": {"label": "Window", "category": "window", "surface": "wall", "color": "#06B6D4"},
    "window frame": {"label": "Window Frame", "category": "window", "surface": "wall", "color": "#06B6D4"},
    
    # Decor
    "rug": {"label": "Area Rug", "category": "furniture", "surface": "floor", "color": "#10B981"},
    "carpet": {"label": "Carpet", "category": "furniture", "surface": "floor", "color": "#059669"},
    "curtain": {"label": "Curtains", "category": "furniture", "surface": "wall", "color": "#A855F7"},
    "mirror": {"label": "Wall Mirror", "category": "decorative", "surface": "wall", "color": "#0EA5E9"},
    "painting": {"label": "Wall Art / Painting", "category": "decorative", "surface": "wall", "color": "#14B8A6"},
    "indoor plant": {"label": "Indoor Plant", "category": "decorative", "surface": "floor", "color": "#22C55E"},
    "television": {"label": "Television", "category": "decorative", "surface": "wall", "color": "#64748B"},
}

# Category-specific confidence thresholds
DEFAULT_CONFIDENCE_THRESHOLDS: Dict[str, float] = {
    "furniture": 0.30,
    "ceiling_light": 0.28,
    "wall_light": 0.28,
    "floor_lamp": 0.28,
    "table_lamp": 0.28,
    "spotlight": 0.28,
    "door": 0.28,
    "window": 0.28,
    "decorative": 0.26,
}

class GroundingDinoDetector:
    """
    Open-vocabulary interior object detector powered by Grounding DINO.
    Detects arbitrary furniture, lighting fixtures, and architectural elements from text queries.
    """
    def __init__(self):
        self.device = settings.DEVICE
        self.processor = None
        self.model = None
        self._load_attempted = False
        self.model_id = getattr(settings, "GROUNDING_DINO_MODEL", "IDEA-Research/grounding-dino-tiny")

    def _lazy_load_model(self):
        if self._load_attempted:
            return
        self._load_attempted = True
        try:
            from transformers import AutoProcessor, AutoModelForZeroShotObjectDetection
            print(f"[Grounding DINO] Loading {self.model_id} on {self.device}...")
            self.processor = AutoProcessor.from_pretrained(self.model_id)
            self.model = AutoModelForZeroShotObjectDetection.from_pretrained(self.model_id)
            self.model.to(self.device)
            self.model.eval()
            print("[Grounding DINO] Model loaded successfully.")
        except Exception as e:
            print(f"[Grounding DINO] Loading failed or deferred: {e}")
            self.processor = None
            self.model = None

    def detect(
        self,
        image_path: str,
        custom_queries: Optional[List[str]] = None,
        box_threshold: float = 0.28,
        text_threshold: float = 0.25,
        iou_threshold: float = 0.60,
    ) -> List[Dict[str, Any]]:
        """
        Runs open-vocabulary interior object detection on input image.
        Returns clean, non-duplicated, normalized detection dictionaries with bounding boxes.
        """
        self._lazy_load_model()
        pil_img = Image.open(image_path).convert("RGB")
        orig_w, orig_h = pil_img.size

        if self.model is None or self.processor is None:
            print("[Grounding DINO] Model not available, returning empty detections")
            return []

        # Build vocabulary prompt batches
        if custom_queries:
            prompt_batches = [{"group": "custom", "text": ". ".join(custom_queries) + "."}]
        else:
            prompt_batches = INTERIOR_VOCABULARY_GROUPS

        raw_detections: List[Dict[str, Any]] = []

        for batch in prompt_batches:
            try:
                inputs = self.processor(images=pil_img, text=batch["text"], return_tensors="pt").to(self.device)
                with torch.no_grad():
                    outputs = self.model(**inputs)

                target_sizes = torch.tensor([[orig_h, orig_w]], device=self.device)
                
                # post_process_grounded_object_detection handles thresholding & box un-normalization
                results = self.processor.post_process_grounded_object_detection(
                    outputs,
                    inputs.input_ids,
                    threshold=box_threshold,
                    text_threshold=text_threshold,
                    target_sizes=target_sizes,
                )[0]

                scores = results["scores"].cpu().numpy()
                boxes = results["boxes"].cpu().numpy() # [xmin, ymin, xmax, ymax]
                
                # Retrieve label strings (supports both 'labels' and 'text_labels')
                if "text_labels" in results:
                    labels = results["text_labels"]
                else:
                    labels = results["labels"]

                for score, label_raw, box in zip(scores, labels, boxes):
                    clean_label_str = str(label_raw).lower().strip().replace("a ", "").replace("an ", "")
                    
                    # Match with normalization metadata
                    matched_info = None
                    for key, info in LABEL_NORMALIZATION.items():
                        if key in clean_label_str or clean_label_str in key:
                            matched_info = info
                            break

                    if matched_info is None:
                        # Fallback for generic text detections
                        category = batch["group"] if batch["group"] in ["furniture", "lighting", "door", "window"] else "furniture"
                        surface = "ceiling" if "ceiling" in clean_label_str or "light" in clean_label_str else "floor"
                        matched_info = {
                            "label": clean_label_str.title(),
                            "category": category,
                            "surface": surface,
                            "color": "#8B5CF6",
                        }

                    # Category-specific confidence threshold check
                    cat = matched_info["category"]
                    req_conf = DEFAULT_CONFIDENCE_THRESHOLDS.get(cat, box_threshold)
                    if float(score) < req_conf:
                        continue

                    # Bounding box coordinates [xmin, ymin, xmax, ymax] -> [x, y, w, h]
                    xmin, ymin, xmax, ymax = box
                    xmin = max(0.0, float(xmin))
                    ymin = max(0.0, float(ymin))
                    xmax = min(float(orig_w), float(xmax))
                    ymax = min(float(orig_h), float(ymax))
                    bw = xmax - xmin
                    bh = ymax - ymin

                    # Filter degenerate boxes
                    if bw < 15 or bh < 15 or (bw * bh) < (orig_w * orig_h * 0.0005):
                        continue

                    raw_detections.append({
                        "raw_label": clean_label_str,
                        "label": matched_info["label"],
                        "category": matched_info["category"],
                        "surface": matched_info["surface"],
                        "color": matched_info["color"],
                        "confidence": round(float(score), 3),
                        "box_xyxy": [xmin, ymin, xmax, ymax],
                        "bbox": [round(xmin, 1), round(ymin, 1), round(bw, 1), round(bh, 1)],
                        "center": [round(xmin + bw / 2, 1), round(ymin + bh / 2, 1)],
                        "area_percentage": round((bw * bh / (orig_w * orig_h)) * 100, 1),
                    })

            except Exception as batch_err:
                print(f"[Grounding DINO] Batch query '{batch['group']}' error: {batch_err}")

        if not raw_detections:
            return []

        # Non-Maximum Suppression (NMS) per category to eliminate duplicates
        final_detections = self._apply_category_nms(raw_detections, iou_threshold=iou_threshold)
        
        # Assign stable unique IDs
        for idx, det in enumerate(final_detections):
            det["id"] = f"det_{det['category']}_{idx + 1}"

        print(f"[Grounding DINO] Found {len(final_detections)} verified interior objects.")
        return final_detections

    def _apply_category_nms(
        self,
        detections: List[Dict[str, Any]],
        iou_threshold: float = 0.60
    ) -> List[Dict[str, Any]]:
        """
        Suppresses redundant bounding boxes of the same or overlapping category,
        while preserving genuinely different co-located objects (e.g. lamp on table).
        """
        if not detections:
            return []

        # Sort detections by confidence descending
        detections.sort(key=lambda d: d["confidence"], reverse=True)
        kept: List[Dict[str, Any]] = []

        for cand in detections:
            cand_box = cand["box_xyxy"]
            cand_cat = cand["category"]
            cand_label = cand["label"]
            
            should_suppress = False
            for prev in kept:
                prev_box = prev["box_xyxy"]
                prev_cat = prev["category"]
                
                iou = self._compute_iou(cand_box, prev_box)
                
                # Aggressive suppression if same label and high IoU
                if cand_label == prev["label"] and iou > 0.45:
                    should_suppress = True
                    break
                
                # Suppression if same category and high overlap
                if cand_cat == prev_cat and iou > iou_threshold:
                    should_suppress = True
                    break

            if not should_suppress:
                kept.append(cand)

        return kept

    @staticmethod
    def _compute_iou(b1: List[float], b2: List[float]) -> float:
        ix1 = max(b1[0], b2[0])
        iy1 = max(b1[1], b2[1])
        ix2 = min(b1[2], b2[2])
        iy2 = min(b1[3], b2[3])
        
        iw = max(0.0, ix2 - ix1)
        ih = max(0.0, iy2 - iy1)
        inter = iw * ih
        
        a1 = (b1[2] - b1[0]) * (b1[3] - b1[1])
        a2 = (b2[2] - b2[0]) * (b2[3] - b2[1])
        union = a1 + a2 - inter
        return inter / union if union > 0 else 0.0

grounding_dino = GroundingDinoDetector()
