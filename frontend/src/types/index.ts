export type SurfaceType = 'wall' | 'floor' | 'ceiling' | 'door' | 'window' | 'furniture' | 'other';

export interface SurfaceMask {
  id: string;
  type: SurfaceType;
  label: string;
  color: string;
  maskUrl?: string; // URL to alpha PNG mask
  polygon?: [number, number][]; // optional polygon boundary
  areaPercentage: number;
}

export interface DetectedObject {
  id: string;
  label: string;
  category: string;
  color?: string;
  bbox: [number, number, number, number]; // [x, y, width, height]
  polygon?: [number, number][]; // [[x, y], ...] exact Photoshop-style silhouette vertices
  center?: [number, number]; // [cx, cy] center of mass
  areaPercentage?: number;
  confidence: number;
  depthEstimate: number; // 0 (near) to 1 (far)
  surface: SurfaceType;
}

export interface CameraIntrinsics {
  fx: number;
  fy: number;
  cx: number;
  cy: number;
  vfov_deg: number;
  aspect_ratio: number;
}

export interface ArchitecturalPlane {
  id: string;
  type: 'floor' | 'ceiling' | 'wall';
  label: string;
  color: string;
  plane_equation: [number, number, number, number]; // [a, b, c, d]
  normal: [number, number, number]; // [nx, ny, nz]
  centroid_3d: [number, number, number]; // [X, Y, Z]
  confidence: number;
  sub_type?: 'left_wall' | 'right_wall' | 'back_wall' | 'main_wall';
}

export type CanvasViewMode = '2d' | 'masks' | '3d';

export interface RoomAnalysis {
  id: string;
  originalImageUrl: string;
  width: number;
  height: number;
  depthMapUrl: string;
  edgeMapUrl: string;
  surfaces: SurfaceMask[];
  objects: DetectedObject[];
  surfaceMaskCompositeUrl?: string;
  wallMaskUrl?: string;
  vanishingPoint?: { x: number; y: number };
  horizonY?: number;
  analysisTimeMs: number;

  // 2.5D & 3D Spatial Attributes
  camera?: CameraIntrinsics;
  normalMapUrl?: string;
  meshGlbUrl?: string;
  pointCloudPlyUrl?: string;
  planes?: ArchitecturalPlane[];
  geometryNpyUrl?: string;
}

export interface WallConfig {
  type: 'none' | 'color' | 'wallpaper';
  color: string; // HEX color, e.g. '#9BAA95'
  wallpaperUrl?: string;
  wallpaperName?: string;
  blendMode: 'multiply' | 'overlay' | 'soft-light';
  opacity: number; // 0.0 to 1.0
  patternScale: number; // in pixels, e.g. 180
}

export type ObjectCategory =
  | 'furniture'
  | 'ceiling_light'
  | 'spotlight'
  | 'wall_light'
  | 'floor_lamp'
  | 'table_lamp'
  | 'decorative'
  | 'other';

export type LightType =
  | 'ceiling_light'
  | 'spotlight'
  | 'wall_light'
  | 'floor_lamp'
  | 'table_lamp'
  | 'led_strip';

export interface LightConfig {
  enabled: boolean;
  type: LightType;
  intensity: number; // 0 to 100
  temperature: number; // 2700K to 6500K
  color: string; // Hex color (derived or custom)
  beamSpread: number; // 15 to 180 degrees
  direction: number; // 0 to 360 degrees (0 = down)
  attenuation: number; // falloff rate
}

export interface CanvasObject {
  id: string;
  name: string;
  category: ObjectCategory;
  imageUrl: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  zIndex: number;
  relativeDepth: number; // 0.0 to 1.0 (estimated or user adjusted)
  isLocked?: boolean;
  snappedSurface?: SurfaceType;
  lightConfig?: LightConfig;
}

export interface PlacementRecommendation {
  id: string;
  objectId?: string;
  x: number;
  y: number;
  scale: number;
  score: number;
  breakdown: {
    fit: number; // F (0.30)
    accessibility: number; // A (0.25)
    collision: number; // C (0.20)
    visualAlignment: number; // V (0.15)
    aestheticBalance: number; // B (0.10)
  };
  reason: string;
  snappedSurface: SurfaceType;
}

export interface AssistantAction {
  id: string;
  type: 'update_light' | 'move_object' | 'remove_object' | 'suggest_wall_color' | 'add_furniture';
  title: string;
  description: string;
  payload: any;
  status: 'pending' | 'accepted' | 'rejected';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  action?: AssistantAction;
}

export interface GenerationSettings {
  prompt?: string;
  style: 'photorealistic' | 'modern_warm' | 'scandinavian' | 'minimalist' | 'industrial';
  preserveGeometry: boolean;
  renderLighting: boolean;
}

export interface GenerationResult {
  id: string;
  beforeImageUrl: string;
  afterImageUrl: string;
  promptUsed: string;
  createdAt: string;
}
