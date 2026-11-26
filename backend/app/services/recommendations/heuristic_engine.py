import math
from typing import List, Dict, Any, Optional

class HeuristicPlacementEngine:
    """
    Evaluates candidate spatial coordinates on the floor plane according to:
    S = 0.30F + 0.25A + 0.20C + 0.15V + 0.10B
    """
    def compute_recommendations(
        self,
        room_analysis: Dict[str, Any],
        category: str,
        obj_w: float,
        obj_h: float,
    ) -> List[Dict[str, Any]]:
        width = room_analysis.get("width", 1200)
        height = room_analysis.get("height", 800)
        horizon = room_analysis.get("horizon_y", height * 0.45)
        existing_objects = room_analysis.get("objects", [])

        # Determine target surface
        if category in ["ceiling_light", "spotlight"]:
            target_surface = "ceiling"
            y_min = int(height * 0.08)
            y_max = int(horizon - 40)
        elif category in ["wall_light"]:
            target_surface = "wall"
            y_min = int(horizon - 60)
            y_max = int(horizon + 60)
        else:
            target_surface = "floor"
            y_min = int(horizon + 40)
            y_max = int(height - obj_h * 0.9)

        # Generate candidate grid positions
        candidates = []
        step_x = max(60, int(width / 10))
        step_y = max(40, int((y_max - y_min) / 5))

        for y in range(y_min, y_max, step_y):
            # Depth factor: objects higher up (closer to horizon) are further back, so perspective scale is smaller
            relative_y = (y - horizon) / max(1, height - horizon)
            depth_scale = 0.65 + 0.35 * max(0.1, min(1.0, relative_y))

            for x in range(int(obj_w * 0.6), int(width - obj_w * 0.6), step_x):
                # 1. Fit (F): Check within room bounds with comfortable margins
                margin_left = x - (obj_w * depth_scale) / 2
                margin_right = width - (x + (obj_w * depth_scale) / 2)
                F = min(1.0, max(0.0, min(margin_left, margin_right) / (width * 0.15)))

                # 2. Collision (C): Distance from existing detected room objects
                min_obstacle_dist = 9999.0
                for obs in existing_objects:
                    bbox = obs["bbox"]  # [ox, oy, ow, oh]
                    obs_center_x = bbox[0] + bbox[2] / 2
                    obs_center_y = bbox[1] + bbox[3] / 2
                    dist = math.hypot(x - obs_center_x, y - obs_center_y)
                    min_obstacle_dist = min(min_obstacle_dist, dist)

                # Penalize overlaps within 120px
                C = min(1.0, max(0.1, min_obstacle_dist / 180.0))

                # 3. Accessibility (A): Clearance around doorways & room edges (clamped to [0, 1])
                dist_from_edges = min(x, width - x)
                A = min(1.0, max(0.0, 0.4 + 0.6 * (dist_from_edges / (width * 0.5))))

                # 4. Visual Alignment (V): Balance relative to room center & walls
                center_dist = abs(x - width / 2) / (width / 2)
                V = min(1.0, max(0.0, 1.0 - (center_dist * 0.35)))

                # 5. Aesthetic Balance (B): Perspective consistency with depth
                B = 0.85 if 0.2 < relative_y < 0.85 else 0.5

                # Total heuristic score: S = 0.30F + 0.25A + 0.20C + 0.15V + 0.10B clamped [0, 1]
                S = min(1.0, max(0.0, (0.30 * F) + (0.25 * A) + (0.20 * C) + (0.15 * V) + (0.10 * B)))

                candidates.append({
                    "x": float(x - (obj_w * depth_scale) / 2),
                    "y": float(y),
                    "scale": round(float(depth_scale), 2),
                    "score": round(float(S), 3),
                    "breakdown": {
                        "fit": round(F, 2),
                        "accessibility": round(A, 2),
                        "collision": round(C, 2),
                        "visual_alignment": round(V, 2),
                        "aesthetic_balance": round(B, 2),
                    },
                    "snapped_surface": target_surface,
                })

        # Sort by score descending and pick top 4 distinct non-overlapping positions
        candidates.sort(key=lambda c: c["score"], reverse=True)
        top_recommendations = []
        for cand in candidates:
            # Check distance from already picked recommendations
            too_close = False
            for picked in top_recommendations:
                if math.hypot(cand["x"] - picked["x"], cand["y"] - picked["y"]) < 160:
                    too_close = True
                    break
            if not too_close:
                top_recommendations.append({
                    "id": f"rec_{len(top_recommendations) + 1}",
                    "x": cand["x"],
                    "y": cand["y"],
                    "scale": cand["scale"],
                    "score": cand["score"],
                    "breakdown": cand["breakdown"],
                    "reason": f"Optimal {cand['snapped_surface']} placement with {int(cand['score']*100)}% spatial clearance and balanced room sightline.",
                    "snapped_surface": cand["snapped_surface"],
                })
            if len(top_recommendations) >= 4:
                break

        return top_recommendations

placement_engine = HeuristicPlacementEngine()
