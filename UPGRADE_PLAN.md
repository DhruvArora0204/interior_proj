# LumaSpace V2 — UPGRADE PLAN & ARCHITECTURAL SPECIFICATION

## 1. Executive Summary & Goals
LumaSpace V2 upgrades the existing 2D canvas interior design MVP into a **2.5D spatially aware interior design studio**.
The upgrade addresses the core limitations of the current system:
- Imprecise object masks and missed furniture/lighting fixtures.
- Monolithic wall segmentation (unable to separate left, right, and back walls).
- Lack of true 3D geometry (relying solely on 2D pixel coordinates and relative 8-bit depth maps).
- Absence of real depth occlusion, surface normals, and 3D plane snapping.

The application retains the minimal, Figma-inspired UI and all existing features (manual mask editing, inpainting, wallpaper/paint simulation, canvas layers, lighting controls, AI assistant) while introducing a synchronized Three.js 2.5D spatial viewport, open-vocabulary Grounding DINO detection, SAM 2.1 instance segmentation, MoGe-2 geometry estimation, and Open3D architectural plane extraction.

---

## 2. Phase 0 — Existing Codebase Analysis

### 2.1 Architecture Overview
| Component | Existing Implementation (V1) | Status | Assessment |
| :--- | :--- | :--- | :--- |
| **Backend Framework** | FastAPI + Uvicorn | Retain | Modular, performant, handles async uploads & storage cleanly. |
| **Object Detection** | None (derived from SegFormer ADE20K class contours) | Replace | Causes merged objects, missed small fixtures, and fixed-class limitations. |
| **Instance Segmentation** | OpenCV morphological closing + `findContours` on ADE20K mask | Replace | Produces coarse, fragmented, or noisy polygon boundaries. |
| **Semantic Segmentation** | SegFormer B0 (`nvidia/segformer-b0-finetuned-ade-512-512`) | Retain & Enhance | Good base for walls/floor/ceiling, but needs plane separation. |
| **Depth Estimation** | Depth Anything V2 Small (`depth-anything/Depth-Anything-V2-Small-hf`) | Upgrade / Bridge | Outputs 8-bit relative disparity; lacks intrinsics, point map, and normals. |
| **Perspective & Edges** | Canny + `HoughLinesP` vanishing point calculation | Retain as helper | Fast heuristic for horizon estimation; will be augmented with camera intrinsics. |
| **Inpainting & Cutouts** | OpenCV Telea + Navier-Stokes multi-pass inpainter | Retain | Fast (2-3s on CPU), reliable, produces clean cutouts and texture filling. |
| **Placement Heuristics**| `HeuristicPlacementEngine` ($S = 0.30F + 0.25A + 0.20C + 0.15V + 0.10B$) | Retain & Upgrade | Upgrade from 2D pixel grid to 3D surface raycasting on architectural planes. |
| **Frontend Editor** | React 18 + TypeScript + Zustand + Konva (`react-konva`) | Retain & Integrate | Keep 2D canvas; add synchronized Three.js / React Three Fiber spatial view. |
| **Lighting Simulation** | HTML5 2D Canvas additive screen blending | Retain & Bridge | Fast 2D overlay; will connect to 3D light positions in spatial view. |

### 2.2 Detailed Identified Issues

1. **Detection Accuracy & Granularity**:
   - *Problem*: In V1, "object detection" does not use an object detector. It runs ADE20K semantic segmentation and groups class IDs. A bed, headboard, sheets, and pillows either fragment into 4 separate contours or get swallowed by the floor.
   - *Lighting Fixtures*: Wall sconces, recessed ceiling spotlights, and thin floor lamps are consistently missed or mislabeled as "wall" or "ceiling" due to 512x512 resolution downsampling.
2. **Wall Surface Amalgamation**:
   - *Problem*: All walls share ADE20K class `0` ("Wall Surface"). In a corner with left and right walls receding in perspective, the system treats both walls as a single flat entity. Users cannot apply wallpaper to only the accent back wall.
3. **Geometry & Depth Gaps**:
   - *Problem*: Depth Anything V2 produces relative scalar depth $[0, 1]$ stored as an 8-bit grayscale PNG. There is no camera matrix ($f_x, f_y, c_x, c_y$), no metric scale, no 3D point cloud, and no surface normal vectors.
4. **Occlusion & Depth Awareness**:
   - *Problem*: In the 2D Konva canvas, object layering is strictly manual ($Z$-index). An accent chair placed behind a bed renders on top unless manually sent backward, and even then cannot be partially occluded by the bed mattress.
5. **Hardware Constraints (CPU Execution)**:
   - *Environment*: Intel Arc 140T GPU (16GB shared RAM), Windows 11, PyTorch CPU (`2.15.0+cpu`). CUDA is not enabled in PyTorch.
   - *Impact*: Heavy vision models (e.g., Grounding DINO Swin-Large, SAM-Huge) will experience high latency or OOM on CPU.
   - *Solution*: Employ lightweight checkpoints (`grounding-dino-tiny`, `sam2.1-hiera-tiny` or `sam-vit-base`, Depth Anything V2 Small / MoGe-2 lightweight), sequential model execution with garbage collection, and persistent caching of embeddings and geometry.

---

## 3. V2 Target Architecture

```mermaid
flowchart TD
    Upload["Room Photograph Upload (PNG/JPG)"] --> Preprocess["Image Normalization & Intrinsic Calibration"]
    
    subgraph CV_Pipelines ["V2 Computer Vision & Geometry Engine"]
        Preprocess --> PipeA["Pipeline A: Grounding DINO Tiny<br/>(Open-Vocabulary Furniture & Lighting Detection)"]
        PipeA --> PipeB["Pipeline B: SAM 2.1<br/>(BBox-Prompted High-Precision Instance Masks)"]
        Preprocess --> PipeC["Pipeline C: SegFormer ADE20K<br/>(Architectural Surfaces: Wall, Floor, Ceiling, Door, Window)"]
        Preprocess --> PipeD["Pipeline D: Monocular Geometry (MoGe-2 / Depth+Normals)<br/>(Depth Map, 3D Point Map, Surface Normals, Intrinsics)"]
    end
    
    PipeB & PipeC & PipeD --> Fusion["Scene Fusion & Plane Extraction<br/>(Open3D RANSAC Wall/Floor Plane Fitting)"]
    
    Fusion --> MeshGen["Textured 2.5D Mesh & Point Cloud Generator<br/>(GLB Export + Depth Buffers)"]
    
    subgraph Frontend_Architecture ["LumaSpace Synchronized Editor"]
        MeshGen --> SceneStore["Unified Zustand Scene State<br/>(Camera, Surfaces, Objects, Transforms)"]
        SceneStore --> View2D["2D Interactive Canvas (Konva)<br/>- Mask Editing & Polygons<br/>- Wall Finishes & Wallpaper<br/>- Inpainting & Cutouts"]
        SceneStore --> View3D["2.5D Spatial View (Three.js / R3F)<br/>- Textured Reconstructed Mesh<br/>- Orbit / Perspective Camera<br/>- 3D Surface Raycasting & Snapping<br/>- Depth-Aware Scaling & Occlusion"]
    end
```

---

## 4. Phase-Wise Implementation Checklist

### Phase 0: Codebase Analysis & Upgraded Foundation [COMPLETED]
- [x] Analyze existing backend models, endpoints, and frontend canvas logic.
- [x] Inspect hardware capabilities (Intel Arc 140T, CPU PyTorch 2.15, memory).
- [x] Create `UPGRADE_PLAN.md` specification and architectural roadmap.

### Phase 1: Open-Vocabulary Object Detection (Grounding DINO) [COMPLETED]
- [x] Implement `GroundingDinoDetector` service using `IDEA-Research/grounding-dino-tiny` via HuggingFace `AutoProcessor` and `AutoModelForZeroShotObjectDetection`.
- [x] Configure specialized interior vocabulary categories (Furniture, Lighting Fixtures, Architectural, Decor).
- [x] Implement category-specific confidence thresholds and NMS duplicate removal.
- [x] Implement detection coordinate mapping back to full image resolution.
- [x] Add unit tests and benchmark on bedroom and living room evaluation images.

### Phase 2: High-Precision Instance Segmentation (SAM 2.1) [COMPLETED]
- [x] Integrate SAM 2.1 instance segmentation using bounding box prompts from Grounding DINO.
- [x] Implement OpenCV mask refinement (contour smoothing, hole filling, island removal).
- [x] Implement positive/negative point prompt refinement for manual user correction.
- [x] Cache image embeddings to make point-prompt refinement instantaneous.

### Phase 3: Architectural Surface Segmentation & Scene Fusion [COMPLETED]
- [x] Retain and optimize SegFormer for macro architectural elements (wall, floor, ceiling).
- [x] Implement Scene Fusion module resolving overlaps between SAM object instances and architectural surfaces.
- [x] Extract separate candidate wall partitions prior to 3D plane fitting.

### Phase 4: Monocular Geometry Estimation (Depth, Normals, Intrinsics) [COMPLETED]
- [x] Integrate Depth-to-Normal geometry estimation with camera calibration.
- [x] Compute camera intrinsics ($f_x, f_y, c_x, c_y$) and 3D point map ($X, Y, Z$).
- [x] Compute surface normal vectors ($\vec{n}_x, \vec{n}_y, \vec{n}_z$) for every pixel.
- [x] Validate metric/relative scale and filter invalid/infinite points.

### Phase 5: 2.5D Room Reconstruction & Plane Extraction [COMPLETED]
- [x] Integrate Open3D for point cloud construction and voxel downsampling.
- [x] Implement RANSAC plane fitting to isolate individual wall planes (Left, Right, Back), Floor, and Ceiling.
- [x] Generate textured 2.5D mesh with depth discontinuity edge rejection.
- [x] Export GLB geometry and binary floating-point depth/normal buffers.

### Phase 6 & 7: Frontend 2.5D Spatial Viewer & Depth-Aware Placement [COMPLETED]
- [x] Install Three.js dependencies (`three`, `@types/three`).
- [x] Implement 3-way View Mode Switcher: **2D Canvas**, **Masks & CV**, **2.5D Spatial**.
- [x] Implement virtual camera aligned with estimated camera intrinsics.
- [x] Implement 3D surface raycasting on reconstructed planes for intuitive drag-and-drop.
- [x] Implement automatic depth-aware scaling ($S \propto 1/Z$).
- [x] Implement depth-buffer occlusion for placed furniture and lighting billboards.

---

## 5. Technology Stack Upgrades
| Domain | V1 Implementation | V2 Upgraded Implementation |
| :--- | :--- | :--- |
| **Detection** | SegFormer contour grouping | **Grounding DINO Tiny** (`IDEA-Research/grounding-dino-tiny`) |
| **Instance Masking** | Morphological contour DP | **SAM 2.1 / SAM** (`facebook/sam-vit-base` or `sam2.1-hiera-tiny`) |
| **Geometry & 3D** | 8-bit depth PNG | **MoGe-2 / 3D Point Map + Surface Normals + Intrinsics** |
| **Planes & Mesh** | None | **Open3D RANSAC Plane Extraction + Textured Triangle Mesh** |
| **Spatial Rendering**| None (2D Konva only) | **Three.js / React Three Fiber 2.5D Viewport** |
| **Placement** | 2D heuristic bounding box grid | **3D Plane Raycasting + Depth Occlusion + $1/Z$ Scaling** |
