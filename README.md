# LumaSpace — Imagine. Design. Illuminate.

> **AI-Powered Interactive 2.5D Interior Design Studio & Lighting Visualizer**

LumaSpace is a Figma-inspired, desktop-first design environment for interior design. It allows users to upload a room photograph, perform automatic 2.5D computer vision analysis (semantic segmentation, monocular depth estimation, edge and vanishing point extraction), manipulate furniture and lighting layers, simulate dynamic lighting conditions in real time, receive algorithmic placement recommendations, collaborate with a multimodal AI assistant, and synthesize finalized photorealistic redesign visualizations.

---

## Visual Design System & Aesthetics

- **Dark Theme**: `#181818` base background, `#202020` sidebar, `#121212` canvas, `#292929` elevated cards, `#333333` subtle borders.
- **Accents**: `#8B5CF6` signature purple for selections, active lighting simulation, AI actions, and recommendation pins.
- **Typography**: Inter with compact, clean hierarchy.
- **Tooling**: Figma-like controls, drag handles, rotation knobs, surface snapping badges, and undo/redo (`Ctrl+Z` / `Ctrl+Y`).

---

## MVP Feature Architecture

### 1. Room Image Analysis & Computer Vision
- **Semantic Segmentation**: Hugging Face `nvidia/segformer-b0-finetuned-ade-512-512` segmenting walls, floors, ceilings, windows, doors, and furniture.
- **Relative Monocular Depth**: `depth-anything/Depth-Anything-V2-Small-hf` estimating normalized depth gradients $[0.0, 1.0]$.
- **Edge & Perspective Estimation**: Bilateral filtering + Canny edge maps + Hough line intersection calculating room horizon line $y_{horizon}$ and central vanishing point.
- **Visual Toggles**: One-click toggles for Surface Segmentation masks, Relative Depth maps, and Architectural Edge maps.

### 2. Interactive Canvas Studio
- **Konva Engine**: Drag-and-drop, smooth zoom (`Scroll Wheel`), pan (`Hand Tool` or middle-click), rotation, resize, opacity, and layer reordering.
- **Surface Validation & Snapping**: Real-time geometric checks (e.g. sofas validate against the floor plane; chandeliers validate against the ceiling).
- **Starter Asset Catalog**: Pre-stocked with transparent modern sofas, accent chairs, arc floor lamps, ceiling pendants, and coffee tables for immediate exploration.

### 3. Real-Time Lighting Simulation Engine
- **Light Categories**: Ceiling lights, spotlights, wall sconces, floor lamps, table lamps, and LED strips.
- **Kelvin Color Temperature (2700K – 6500K)**:
  - Warm White (2700K)
  - Soft Warm (3000K)
  - Neutral White (4000K)
  - Cool White (5000K)
  - Daylight (6500K)
- **Shader Compositing**: Additive & screen blending, directional cone angle spreads, custom tint picker, depth attenuation factor $1 / (1 + \text{depth} \times 0.8)$, and wall sconce up/down wash.

### 4. Intelligent Furniture Placement Engine
- **Heuristic Scoring Function**:
  $$S = 0.30F + 0.25A + 0.20C + 0.15V + 0.10B$$
  - $F$: Available space & boundary fit
  - $A$: Doorway & pathway accessibility
  - $C$: Collision avoidance with existing obstacles
  - $V$: Visual alignment relative to walls & center
  - $B$: Aesthetic balance & depth perspective consistency
- Visualizes ranked candidate targets directly on canvas with 1-click application.

### 5. Multimodal AI Interior Design Assistant
- Context-aware design consultant receiving room dimensions, detected surfaces, and active canvas objects.
- Conversational chat interface with quick prompts ("Make this room cozier", "Suggest warm white lighting", "Recommend a wall color").
- Returns structured JSON action cards with "Apply Modification" and "Decline" buttons.

### 6. Photorealistic Redesign Generation
- Controlled synthesis merging room geometry, perspective, added layers, and lighting bounce into a high-resolution render.
- Interactive split before-and-after comparison slider.
- High-resolution image export.

---

## Directory Structure

```text
interior_proj/
│
├── frontend/                     # React 18 + TypeScript + Vite + Tailwind CSS + Konva
│   ├── src/
│   │   ├── components/
│   │   │   ├── canvas/          # RoomCanvas, LightingCanvasOverlay
│   │   │   ├── layout/          # TopNavbar, LeftSidebar
│   │   │   ├── properties/      # RightPropertiesPanel
│   │   │   ├── assistant/       # AIAssistantDrawer
│   │   │   └── generation/      # GenerateModal
│   │   ├── stores/              # Zustand editor store with history stack
│   │   ├── services/            # REST API client
│   │   ├── types/               # TypeScript interfaces
│   │   ├── utils/               # Color temperature Kelvin conversions
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts
│
├── backend/                      # FastAPI + PyTorch + Transformers + OpenCV
│   ├── app/
│   │   ├── api/                 # Room, Objects, Recommendations, Assistant, Generate
│   │   ├── core/                # Configuration & storage setup
│   │   ├── schemas/             # Pydantic v2 data models
│   │   ├── services/
│   │   │   ├── cv/              # Segmentation, Depth, Edges & Spatial Analyzer
│   │   │   ├── classification/  # CLIP & zero-shot classification
│   │   │   ├── recommendations/ # Heuristic placement scoring engine
│   │   │   ├── assistant/       # Multimodal LLM service
│   │   │   └── generation/      # Controlled image synthesis
│   │   └── main.py
│   ├── tests/                   # Automated backend unit test suite
│   └── requirements.txt
│
├── storage/                      # Persistent uploads, masks, depth maps, and output renders
├── DEVELOPMENT.md                # Development phase tracker
├── README.md
└── .env.example
```

---

## Quickstart & Execution

### 1. Backend Setup
> **Note**: Machine learning libraries (PyTorch, torchvision, Open3D, and NumPy) require **Python 3.10 or 3.11** for pre-compiled binary wheels. Avoid Python 3.13/3.14.

```bash
cd backend

# Create virtual environment using Python 3.11:
py -3.11 -m venv venv
# or: python3.11 -m venv venv

# Activate virtual environment:
.\venv\Scripts\activate   # Windows
# or: source venv/bin/activate  # Linux/macOS

# Install dependencies:
pip install -r requirements.txt

# Start FastAPI server on port 8000:
uvicorn app.main:app --reload --port 8000
```
API Documentation will be available at `http://localhost:8000/docs`.

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Visit `http://localhost:5173` to access the LumaSpace Interactive Studio.

### 3. Running Unit Tests
```bash
.\backend\venv\Scripts\python.exe -m unittest backend/tests/test_api.py
```
