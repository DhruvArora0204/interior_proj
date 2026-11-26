import os
from typing import Dict, Any, Tuple
from PIL import Image
import torch

from app.core.config import settings

CANDIDATE_LABELS = {
    "furniture": "a photo of a sofa, chair, couch, bed, desk, or table furniture",
    "ceiling_light": "a photo of a ceiling light, chandelier, or pendant light fixture",
    "spotlight": "a photo of a spotlight or track light fixture",
    "wall_light": "a photo of a wall sconce or wall-mounted lamp light",
    "floor_lamp": "a photo of a tall floor lamp standing light",
    "table_lamp": "a photo of a small table lamp or desk lamp",
    "decorative": "a photo of a potted plant, vase, artwork, mirror, or decorative room object",
}

class ObjectClassifier:
    def __init__(self):
        self.device = settings.DEVICE
        self.model = None
        self.processor = None
        self._load_attempted = False

    def _lazy_load(self):
        if self._load_attempted:
            return
        self._load_attempted = True
        try:
            from transformers import CLIPProcessor, CLIPModel
            print(f"[Classifier] Loading CLIP model: {settings.CLIP_MODEL} on {self.device}...")
            self.processor = CLIPProcessor.from_pretrained(settings.CLIP_MODEL)
            self.model = CLIPModel.from_pretrained(settings.CLIP_MODEL)
            self.model.to(self.device)
            self.model.eval()
            print("[Classifier] CLIP loaded successfully.")
        except Exception as e:
            print(f"[Classifier] CLIP unavailable, fallback to aspect-ratio classifier: {e}")
            self.model = None

    def classify(self, image_path: str, filename: str) -> Dict[str, Any]:
        """
        Classifies uploaded object image.
        Returns:
            category: string category identifier
            name: friendly label
            confidence: float 0 to 1
        """
        # Keyword heuristics from filename first (instant zero-latency)
        lower_name = filename.lower()
        if any(k in lower_name for k in ["chandelier", "pendant", "ceiling"]):
            return {"category": "ceiling_light", "name": "Ceiling Light Fixture", "confidence": 0.95}
        if any(k in lower_name for k in ["spotlight", "track_light"]):
            return {"category": "spotlight", "name": "Spotlight", "confidence": 0.95}
        if any(k in lower_name for k in ["sconce", "wall"]):
            return {"category": "wall_light", "name": "Wall Light Fixture", "confidence": 0.95}
        if any(k in lower_name for k in ["floor_lamp", "floor lamp", "standing"]):
            return {"category": "floor_lamp", "name": "Floor Lamp", "confidence": 0.95}
        if any(k in lower_name for k in ["table_lamp", "table lamp", "desk lamp"]):
            return {"category": "table_lamp", "name": "Table Lamp", "confidence": 0.95}
        if any(k in lower_name for k in ["sofa", "couch", "chair", "table", "bed", "shelf", "armchair"]):
            return {"category": "furniture", "name": "Furniture Piece", "confidence": 0.92}
        if any(k in lower_name for k in ["plant", "vase", "decor", "art", "mirror", "monstera"]):
            return {"category": "decorative", "name": "Decorative Object", "confidence": 0.90}

        # Lazy load CLIP model if needed
        self._lazy_load()
        pil_img = Image.open(image_path).convert("RGB")
        w, h = pil_img.size

        # Zero-shot CLIP classification
        if self.model is not None and self.processor is not None:
            try:
                labels = list(CANDIDATE_LABELS.keys())
                prompts = [CANDIDATE_LABELS[k] for k in labels]
                inputs = self.processor(text=prompts, images=pil_img, return_tensors="pt", padding=True).to(self.device)
                with torch.no_grad():
                    outputs = self.model(**inputs)
                    logits_per_image = outputs.logits_per_image
                    probs = logits_per_image.softmax(dim=1)[0].cpu().numpy()
                best_idx = int(probs.argmax())
                best_category = labels[best_idx]
                return {
                    "category": best_category,
                    "name": best_category.replace("_", " ").title(),
                    "confidence": round(float(probs[best_idx]), 2),
                }
            except Exception as e:
                print(f"[Classifier] CLIP inference error: {e}")

        # Geometric aspect ratio fallback
        aspect = h / max(1, w)
        if aspect > 1.8:
            return {"category": "floor_lamp", "name": "Floor Lamp", "confidence": 0.75}
        elif aspect < 0.65:
            return {"category": "furniture", "name": "Living Furniture", "confidence": 0.8}
        return {"category": "decorative", "name": "Interior Accent Object", "confidence": 0.7}

classifier = ObjectClassifier()
