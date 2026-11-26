import os
import cv2
import numpy as np
from PIL import Image
import torch

from app.core.config import settings

class DepthEstimator:
    def __init__(self):
        self.device = settings.DEVICE
        self.pipe = None
        self._load_attempted = False

    def _lazy_load_model(self):
        if self._load_attempted:
            return
        self._load_attempted = True
        try:
            from transformers import pipeline
            print(f"[Depth] Loading depth estimation pipeline: {settings.DEPTH_MODEL} on {self.device}...")
            self.pipe = pipeline(
                task="depth-estimation",
                model=settings.DEPTH_MODEL,
                device=0 if self.device == "cuda" else -1,
            )
            print("[Depth] Depth model loaded.")
        except Exception as e:
            print(f"[Depth] Deep model loading deferred or fallback: {e}")
            self.pipe = None

    def estimate_depth(self, image_path: str, output_path: str) -> np.ndarray:
        """
        Estimates relative depth:
        0.0 = closest to camera
        1.0 = furthest away (back wall)
        Saves visual normalized depth map PNG to output_path.
        Returns:
            depth_normalized: 2D numpy array [H, W] float32 in [0, 1]
        """
        self._lazy_load_model()
        pil_img = Image.open(image_path).convert("RGB")
        w, h = pil_img.size

        if self.pipe is not None:
            try:
                result = self.pipe(pil_img)
                depth_pil = result["depth"]
                depth_np = np.array(depth_pil, dtype=np.float32)
                # Resize to match original image
                depth_np = cv2.resize(depth_np, (w, h), interpolation=cv2.INTER_LINEAR)
                # Normalize 0 to 1
                min_v, max_v = depth_np.min(), depth_np.max()
                if max_v > min_v:
                    depth_norm = (depth_np - min_v) / (max_v - min_v)
                else:
                    depth_norm = np.zeros_like(depth_np)

                # Save grayscale visualization
                depth_vis = (depth_norm * 255).astype(np.uint8)
                cv2.imwrite(output_path, depth_vis)
                return depth_norm
            except Exception as e:
                print(f"[Depth] Inference error: {e}")

        # Geometric 2.5D perspective fallback:
        # Distance increases with height up to the room horizon line
        horizon = int(h * 0.45)
        depth_norm = np.zeros((h, w), dtype=np.float32)
        for y in range(h):
            dist_to_horizon = abs(y - horizon)
            # Closer to camera at bottom and top, furthest at vanishing horizon
            depth_norm[y, :] = 1.0 - (dist_to_horizon / max(horizon, h - horizon))

        depth_norm = np.clip(depth_norm, 0.0, 1.0)
        depth_vis = (depth_norm * 255).astype(np.uint8)
        cv2.imwrite(output_path, depth_vis)
        return depth_norm

depth_estimator = DepthEstimator()
