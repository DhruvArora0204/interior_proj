import os
import math
from typing import Dict, Any, Tuple, Optional
import numpy as np
import cv2
from PIL import Image

from app.core.config import settings

class GeometryEngine:
    """
    Monocular 3D geometry engine.
    Computes camera intrinsics, dense 3D point map (X, Y, Z), surface normal vectors,
    and validity masks from monocular depth and room perspective.
    """
    def __init__(self):
        self.default_vfov_deg = 58.0  # Typical smartphone / DSLR interior FOV

    def compute_geometry(
        self,
        image_path: str,
        depth_norm: np.ndarray,
        output_prefix: str,
        horizon_y: Optional[float] = None,
    ) -> Dict[str, Any]:
        """
        Converts normalized depth and image dimensions into calibrated 3D coordinates,
        surface normals, and camera parameters.
        """
        img = cv2.imread(image_path)
        h, w = img.shape[:2]

        # 1. Camera Intrinsics Estimation
        # focal length from vertical field of view
        vfov_rad = math.radians(self.default_vfov_deg)
        fy = (h / 2.0) / math.tan(vfov_rad / 2.0)
        fx = fy  # Square pixels assumption
        cx = w / 2.0
        # If horizon_y is detected from vanishing perspective, adjust principal point cy
        cy = float(horizon_y) if horizon_y is not None and (0.25 * h < horizon_y < 0.75 * h) else (h / 2.0)

        # 2. Metric / Relative Depth Scaling
        # Typical interior room depths range from ~1.2m (foreground) to ~5.5m (far walls)
        Z_MIN = 1.2
        Z_MAX = 5.8
        # Depth Anything produces disparity/relative depth where 0=near, 1=far
        # Map to metric Z in meters
        Z = Z_MIN + (depth_norm * (Z_MAX - Z_MIN)).astype(np.float32)

        # 3. Dense 3D Point Map (X, Y, Z)
        # X = (u - cx) * Z / fx
        # Y = (v - cy) * Z / fy
        u_grid, v_grid = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
        X = (u_grid - cx) * Z / fx
        Y = (v_grid - cy) * Z / fy
        points_3d = np.stack([X, Y, Z], axis=-1)  # [H, W, 3]

        # 4. Surface Normal Map from Spatial Gradients
        # Compute horizontal and vertical tangent vectors:
        # dP/du and dP/dv using Sobel filters
        tangent_u = cv2.Sobel(points_3d, cv2.CV_32F, 1, 0, ksize=3)
        tangent_v = cv2.Sobel(points_3d, cv2.CV_32F, 0, 1, ksize=3)

        # Normal is the normalized cross product: N = dP/du x dP/dv
        normals = np.cross(tangent_u, tangent_v)
        norm_mag = np.linalg.norm(normals, axis=-1, keepdims=True)
        norm_mag[norm_mag < 1e-6] = 1e-6
        normals = normals / norm_mag  # Unit normal vectors [H, W, 3] in camera frame

        # Invert normals pointing away from camera (Z should point towards camera: Nz > 0)
        flip_mask = normals[..., 2] < 0
        normals[flip_mask] = -normals[flip_mask]

        # 5. Surface Normal RGB Visualization Map
        # Map [-1, 1] -> [0, 255] RGB: (R=X, G=Y, B=Z)
        norm_vis = ((normals + 1.0) * 0.5 * 255.0).clip(0, 255).astype(np.uint8)
        norm_filename = f"{output_prefix}_normals.png"
        norm_path = str(settings.STORAGE_DIR / norm_filename)
        # OpenCV uses BGR
        cv2.imwrite(norm_path, cv2.cvtColor(norm_vis, cv2.COLOR_RGB2BGR))

        # 6. Validity Mask (check for finite values and valid depth ranges)
        validity = (np.isfinite(Z) & (Z >= Z_MIN) & (Z <= Z_MAX)).astype(np.uint8) * 255
        val_filename = f"{output_prefix}_validity.png"
        val_path = str(settings.STORAGE_DIR / val_filename)
        cv2.imwrite(val_path, validity)

        # 7. Save binary raw geometry arrays for precision 3D consumption
        geom_filename = f"{output_prefix}_geom.npy"
        geom_path = str(settings.STORAGE_DIR / geom_filename)
        # Store downsampled float16 representation for fast web loading (downsampled by 4)
        points_downsampled = points_3d[::4, ::4, :].astype(np.float16)
        normals_downsampled = normals[::4, ::4, :].astype(np.float16)
        np.save(geom_path, {"points": points_downsampled, "normals": normals_downsampled})

        return {
            "camera": {
                "fx": round(float(fx), 2),
                "fy": round(float(fy), 2),
                "cx": round(float(cx), 2),
                "cy": round(float(cy), 2),
                "vfov_deg": self.default_vfov_deg,
                "aspect_ratio": round(w / h, 3),
            },
            "depth_range": {"min_m": Z_MIN, "max_m": Z_MAX},
            "normal_map_url": f"/storage/{norm_filename}",
            "validity_mask_url": f"/storage/{val_filename}",
            "geometry_npy_url": f"/storage/{geom_filename}",
            "points_3d": points_3d,
            "normals": normals,
        }

geometry_engine = GeometryEngine()
