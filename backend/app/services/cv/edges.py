import cv2
import numpy as np
from typing import Dict, Tuple, Optional

def extract_edges_and_perspective(
    image_path: str, output_path: str
) -> Tuple[np.ndarray, Optional[Dict[str, float]], float]:
    """
    Computes:
    1. Canny edge map with bilateral filtering to preserve crisp architectural boundaries.
    2. Vanishing point and room horizon estimation via Hough line transform.
    Saves edge map PNG to output_path.
    Returns:
        edge_map: 2D uint8
        vanishing_point: {"x": float, "y": float} or None
        horizon_y: estimated float Y coordinate of horizon line
    """
    img = cv2.imread(image_path)
    h, w = img.shape[:2]
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    # Bilateral filter reduces surface texture noise while keeping wall corners sharp
    smooth = cv2.bilateralFilter(gray, 7, 75, 75)
    edges = cv2.Canny(smooth, 50, 150, apertureSize=3)

    # Save edge map
    cv2.imwrite(output_path, edges)

    # Hough Line Transform to detect converging architectural line segments
    lines = cv2.HoughLinesP(
        edges,
        rho=1,
        theta=np.pi / 180,
        threshold=80,
        minLineLength=int(w * 0.15),
        maxLineGap=20,
    )

    intersections = []
    if lines is not None:
        # Filter for diagonal lines (perspective convergence lines)
        slopes = []
        for line in lines:
            coords = np.array(line).reshape(-1)
            if len(coords) < 4:
                continue
            x1, y1, x2, y2 = int(coords[0]), int(coords[1]), int(coords[2]), int(coords[3])
            if x2 - x1 != 0:
                slope = (y2 - y1) / (x2 - x1)
                # Keep lines with angles between 15° and 75°
                if 0.25 < abs(slope) < 3.5:
                    slopes.append((slope, (x1, y1, x2, y2)))

        # Find pair intersections
        for i in range(min(15, len(slopes))):
            s1, l1 = slopes[i]
            for j in range(i + 1, min(15, len(slopes))):
                s2, l2 = slopes[j]
                if abs(s1 - s2) > 0.3:
                    # Line 1: y - y1 = s1*(x - x1) -> s1*x - y = s1*x1 - y1
                    # Line 2: y - y2 = s2*(x - x2) -> s2*x - y = s2*x2 - y2
                    A = np.array([[s1, -1], [s2, -1]])
                    b = np.array([s1 * l1[0] - l1[1], s2 * l2[0] - l2[1]])
                    try:
                        pt = np.linalg.solve(A, b)
                        # Keep realistic intersection within or near frame
                        if -0.2 * w <= pt[0] <= 1.2 * w and 0.1 * h <= pt[1] <= 0.8 * h:
                            intersections.append(pt)
                    except np.linalg.LinAlgError:
                        continue

    if len(intersections) > 0:
        median_vp = np.median(intersections, axis=0)
        vanishing_point = {"x": float(median_vp[0]), "y": float(median_vp[1])}
        horizon_y = float(median_vp[1])
    else:
        # Default perspective horizon
        vanishing_point = {"x": float(w * 0.5), "y": float(h * 0.45)}
        horizon_y = float(h * 0.45)

    return edges, vanishing_point, horizon_y
