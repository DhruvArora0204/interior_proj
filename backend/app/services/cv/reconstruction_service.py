import os
import math
from pathlib import Path
from typing import Dict, List, Any, Tuple, Optional
import numpy as np
import cv2
import open3d as o3d
import trimesh
from PIL import Image

from app.core.config import settings

class ReconstructionService:
    """
    2.5D Room Reconstruction Engine.
    Converts 3D point maps and semantic segmentations into:
    1. Segmented architectural planes (Floor, Ceiling, Left Wall, Right Wall, Back Wall).
    2. Textured 2.5D mesh (GLB) with edge-tear rejection.
    3. Colored 3D point cloud (PLY).
    """
    def reconstruct_scene(
        self,
        project_id: str,
        image_path: str,
        points_3d: np.ndarray,
        normals: np.ndarray,
        seg_map: np.ndarray,
    ) -> Dict[str, Any]:
        h, w = points_3d.shape[:2]
        img_bgr = cv2.imread(image_path)
        img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)

        # 1. Architectural Plane Extraction via Open3D RANSAC
        planes = self._extract_architectural_planes(points_3d, normals, seg_map)

        # 2. Textured 2.5D Mesh Generation (GLB)
        glb_filename = f"{project_id}_mesh.glb"
        glb_path = str(settings.STORAGE_DIR / glb_filename)
        self._generate_textured_mesh(points_3d, img_rgb, glb_path)

        # 3. Colored Point Cloud Generation (PLY)
        ply_filename = f"{project_id}_points.ply"
        ply_path = str(settings.STORAGE_DIR / ply_filename)
        self._export_point_cloud(points_3d, img_rgb, normals, ply_path)

        return {
            "mesh_glb_url": f"/storage/{glb_filename}",
            "point_cloud_ply_url": f"/storage/{ply_filename}",
            "planes": planes,
        }

    def _extract_architectural_planes(
        self,
        points_3d: np.ndarray,
        normals: np.ndarray,
        seg_map: np.ndarray,
    ) -> List[Dict[str, Any]]:
        """
        Extracts dominant planar equations [a, b, c, d] for:
        - Floor (normals pointing up, Y < 0 in standard camera coordinate system)
        - Ceiling (normals pointing down)
        - Individual Walls (separated into Left, Right, Back walls by surface normal azimuth)
        """
        h, w = points_3d.shape[:2]
        detected_planes: List[Dict[str, Any]] = []

        # ADE20K classes:
        # Floor: 3, 6, 28
        # Ceiling: 5
        # Wall: 0, 1
        floor_mask = np.isin(seg_map, [3, 6, 28])
        ceil_mask = (seg_map == 5)
        wall_mask = np.isin(seg_map, [0, 1])

        # A. Floor Plane RANSAC
        floor_plane = self._fit_ransac_plane_for_mask(
            points_3d, floor_mask, "floor", "Floor Plane", "#34D399"
        )
        if floor_plane:
            detected_planes.append(floor_plane)

        # B. Ceiling Plane RANSAC
        ceil_plane = self._fit_ransac_plane_for_mask(
            points_3d, ceil_mask, "ceiling", "Ceiling Plane", "#F472B6"
        )
        if ceil_plane:
            detected_planes.append(ceil_plane)

        # C. Individual Wall Planes Separation
        # Cluster wall pixels into Left Wall, Right Wall, and Back Wall
        # using normal orientation (X component of surface normal)
        # In camera frame:
        # Left wall has normal pointing toward right (+X)
        # Right wall has normal pointing toward left (-X)
        # Back wall has normal facing camera (+Z)
        if np.any(wall_mask):
            wall_normals_x = normals[..., 0]
            wall_normals_z = normals[..., 2]

            left_wall_mask = wall_mask & (wall_normals_x > 0.35)
            right_wall_mask = wall_mask & (wall_normals_x < -0.35)
            back_wall_mask = wall_mask & (np.abs(wall_normals_x) <= 0.35) & (wall_normals_z > 0.4)

            # Fit separate planes
            left_plane = self._fit_ransac_plane_for_mask(
                points_3d, left_wall_mask, "wall", "Left Wall", "#60A5FA"
            )
            if left_plane:
                left_plane["sub_type"] = "left_wall"
                detected_planes.append(left_plane)

            right_plane = self._fit_ransac_plane_for_mask(
                points_3d, right_wall_mask, "wall", "Right Wall", "#3B82F6"
            )
            if right_plane:
                right_plane["sub_type"] = "right_wall"
                detected_planes.append(right_plane)

            back_plane = self._fit_ransac_plane_for_mask(
                points_3d, back_wall_mask, "wall", "Back Wall", "#93C5FD"
            )
            if back_plane:
                back_plane["sub_type"] = "back_wall"
                detected_planes.append(back_plane)

            # Fallback if partition was too sparse
            if not (left_plane or right_plane or back_plane):
                general_wall = self._fit_ransac_plane_for_mask(
                    points_3d, wall_mask, "wall", "Main Wall Plane", "#60A5FA"
                )
                if general_wall:
                    general_wall["sub_type"] = "main_wall"
                    detected_planes.append(general_wall)

        return detected_planes

    def _fit_ransac_plane_for_mask(
        self,
        points_3d: np.ndarray,
        mask: np.ndarray,
        surface_type: str,
        label: str,
        color: str,
    ) -> Optional[Dict[str, Any]]:
        """
        Runs Open3D RANSAC plane fitting on points belonging to the mask.
        """
        pts = points_3d[mask]
        if len(pts) < 150:
            return None

        # Subsample for fast, robust fitting (max 10,000 points)
        if len(pts) > 10000:
            indices = np.random.choice(len(pts), 10000, replace=False)
            pts_sub = pts[indices]
        else:
            pts_sub = pts

        pcd = o3d.geometry.PointCloud()
        pcd.points = o3d.utility.Vector3dVector(pts_sub)

        try:
            plane_model, inliers = pcd.segment_plane(
                distance_threshold=0.08, ransac_n=3, num_iterations=400
            )
            [a, b, c, d] = plane_model

            # Ensure consistent normal orientation
            norm_mag = math.sqrt(a * a + b * b + c * c)
            if norm_mag > 1e-6:
                a, b, c, d = a / norm_mag, b / norm_mag, c / norm_mag, d / norm_mag

            inlier_ratio = round(len(inliers) / len(pts_sub), 2)
            centroid = np.mean(pts_sub[inliers], axis=0) if len(inliers) > 0 else np.mean(pts_sub, axis=0)

            return {
                "id": f"plane_{surface_type}_{label.lower().replace(' ', '_')}",
                "type": surface_type,
                "label": label,
                "color": color,
                "plane_equation": [round(float(a), 4), round(float(b), 4), round(float(c), 4), round(float(d), 4)],
                "normal": [round(float(a), 3), round(float(b), 3), round(float(c), 3)],
                "centroid_3d": [round(float(centroid[0]), 2), round(float(centroid[1]), 2), round(float(centroid[2]), 2)],
                "confidence": inlier_ratio,
            }
        except Exception as e:
            print(f"[RANSAC Plane] Error fitting {label}: {e}")
            return None

    def _generate_textured_mesh(
        self,
        points_3d: np.ndarray,
        img_rgb: np.ndarray,
        output_glb_path: str,
        grid_step: int = 8,
        depth_tear_threshold: float = 0.45,
    ):
        """
        Generates an optimized textured 2.5D triangle mesh exported as GLB.
        Rejects triangles whose edges span large depth discontinuities (|ΔZ| > threshold)
        to prevent artificial stretching between foreground furniture and background walls.
        """
        h, w = points_3d.shape[:2]

        # Downsampled grid for smooth WebGL rendering (~150x150 vertices)
        sampled_pts = points_3d[::grid_step, ::grid_step, :]
        gh, gw = sampled_pts.shape[:2]

        # UV coordinates [0, 1] aligned with image
        u_vals = np.linspace(0.0, 1.0, gw)
        v_vals = np.linspace(0.0, 1.0, gh)
        uu, vv = np.meshgrid(u_vals, v_vals)

        # Flatted vertices and UVs
        vertices = sampled_pts.reshape(-1, 3).astype(np.float32)
        uvs = np.stack([uu, 1.0 - vv], axis=-1).reshape(-1, 2).astype(np.float32)

        # Build quad triangle faces with depth edge rejection
        faces = []
        for j in range(gh - 1):
            for i in range(gw - 1):
                i00 = j * gw + i
                i10 = j * gw + (i + 1)
                i01 = (j + 1) * gw + i
                i11 = (j + 1) * gw + (i + 1)

                z00 = vertices[i00, 2]
                z10 = vertices[i10, 2]
                z01 = vertices[i01, 2]
                z11 = vertices[i11, 2]

                # Triangle 1: (i00, i10, i01)
                d_z1 = max(abs(z00 - z10), abs(z10 - z01), abs(z01 - z00))
                if d_z1 < depth_tear_threshold:
                    faces.append([i00, i10, i01])

                # Triangle 2: (i10, i11, i01)
                d_z2 = max(abs(z10 - z11), abs(z11 - z01), abs(z01 - z10))
                if d_z2 < depth_tear_threshold:
                    faces.append([i10, i11, i01])

        faces_np = np.array(faces, dtype=np.int32)

        # Create textured mesh using downsampled texture (max 1024px for quick loading)
        tex_h = min(1024, h)
        tex_w = min(1024, w)
        tex_img = cv2.resize(img_rgb, (tex_w, tex_h), interpolation=cv2.INTER_AREA)
        pil_tex = Image.fromarray(tex_img)

        visual = trimesh.visual.TextureVisuals(uv=uvs, image=pil_tex)
        mesh = trimesh.Trimesh(vertices=vertices, faces=faces_np, visual=visual, process=False)

        # Export to GLB
        glb_data = mesh.export(file_type="glb")
        with open(output_glb_path, "wb") as f:
            f.write(glb_data)
        print(f"[2.5D Mesh] Exported {len(vertices)} vertices, {len(faces)} faces to {output_glb_path}")

    def _export_point_cloud(
        self,
        points_3d: np.ndarray,
        img_rgb: np.ndarray,
        normals: np.ndarray,
        output_ply_path: str,
        step: int = 4,
    ):
        """
        Exports a colored 3D point cloud with surface normals to PLY.
        """
        pts = points_3d[::step, ::step, :].reshape(-1, 3)
        colors = (img_rgb[::step, ::step, :].reshape(-1, 3) / 255.0).astype(np.float64)
        norms = normals[::step, ::step, :].reshape(-1, 3).astype(np.float64)

        # Filter invalid
        valid_idx = np.isfinite(pts[:, 2]) & (pts[:, 2] > 0.5) & (pts[:, 2] < 10.0)
        pcd = o3d.geometry.PointCloud()
        pcd.points = o3d.utility.Vector3dVector(pts[valid_idx])
        pcd.colors = o3d.utility.Vector3dVector(colors[valid_idx])
        pcd.normals = o3d.utility.Vector3dVector(norms[valid_idx])

        o3d.io.write_point_cloud(output_ply_path, pcd, write_ascii=False)
        print(f"[Point Cloud] Exported {len(pts[valid_idx])} colored points to {output_ply_path}")

reconstruction_service = ReconstructionService()
