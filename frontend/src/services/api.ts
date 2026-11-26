import { RoomAnalysis, PlacementRecommendation, GenerationResult, ObjectCategory } from '../types';

const API_BASE = '/api';

export const api = {
  async uploadRoom(file: File): Promise<{ projectId: string; imageUrl: string; width: number; height: number }> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_BASE}/room/upload`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Failed to upload room photograph' }));
      throw new Error(err.detail || 'Upload failed');
    }
    return res.json();
  },

  async loadDemo(demoId: string = 'living'): Promise<{ projectId: string; imageUrl: string; width: number; height: number }> {
    const res = await fetch(`${API_BASE}/room/load-demo?demo_id=${demoId}`, {
      method: 'POST',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Failed to load demo room' }));
      throw new Error(err.detail || 'Demo room failed to load');
    }
    return res.json();
  },

  async analyzeRoom(projectId: string): Promise<RoomAnalysis> {
    const res = await fetch(`${API_BASE}/room/analyze/${projectId}`, {
      method: 'POST',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Room analysis failed' }));
      throw new Error(err.detail || 'Analysis failed');
    }
    const data = await res.json();
    return {
      id: data.id,
      originalImageUrl: data.originalImageUrl || data.original_image_url,
      width: data.width,
      height: data.height,
      depthMapUrl: data.depthMapUrl || data.depth_map_url,
      edgeMapUrl: data.edgeMapUrl || data.edge_map_url,
      surfaceMaskCompositeUrl: data.surfaceMaskCompositeUrl || data.surface_mask_composite_url,
      wallMaskUrl: data.wallMaskUrl || data.wall_mask_url,
      vanishingPoint: data.vanishingPoint || data.vanishing_point,
      horizonY: data.horizonY ?? data.horizon_y,
      analysisTimeMs: data.analysisTimeMs ?? data.analysis_time_ms ?? 0,
      surfaces: (data.surfaces || []).map((s: any) => ({
        id: s.id,
        type: s.type,
        label: s.label,
        color: s.color,
        maskUrl: s.maskUrl || s.mask_url,
        polygon: s.polygon,
        areaPercentage: s.areaPercentage ?? s.area_percentage ?? 0,
      })),
      objects: (data.objects || []).map((o: any) => ({
        id: o.id,
        label: o.label,
        category: o.category,
        color: o.color,
        bbox: o.bbox,
        polygon: o.polygon,
        center: o.center,
        areaPercentage: o.areaPercentage ?? o.area_percentage ?? 0,
        confidence: o.confidence,
        depthEstimate: o.depthEstimate ?? o.depth_estimate ?? 0.5,
        surface: o.surface,
      })),
      camera: data.camera,
      normalMapUrl: data.normalMapUrl || data.normal_map_url,
      meshGlbUrl: data.meshGlbUrl || data.mesh_glb_url,
      pointCloudPlyUrl: data.pointCloudPlyUrl || data.point_cloud_ply_url,
      planes: data.planes || [],
      geometryNpyUrl: data.geometryNpyUrl || data.geometry_npy_url,
    };
  },

  async refineMask(
    projectId: string,
    objectId?: string,
    box?: [number, number, number, number],
    positivePoints: [number, number][] = [],
    negativePoints: [number, number][] = []
  ): Promise<{
    success: boolean;
    polygon: [number, number][];
    bbox: [number, number, number, number];
    object?: any;
  }> {
    const res = await fetch(`${API_BASE}/room/refine-mask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, objectId, box, positivePoints, negativePoints }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Mask refinement failed' }));
      throw new Error(err.detail || 'Mask refinement failed');
    }
    return res.json();
  },

  async inpaintObject(
    projectId: string,
    polygon: [number, number][],
    objectId?: string
  ): Promise<{ success: boolean; imageUrl: string; analysis: RoomAnalysis }> {
    const res = await fetch(`${API_BASE}/room/inpaint`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, polygon, objectId }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Inpainting failed' }));
      throw new Error(err.detail || 'Inpainting failed');
    }
    const data = await res.json();
    return data;
  },

  async extractObject(
    projectId: string,
    polygon: [number, number][],
    label?: string,
    category?: string
  ): Promise<{
    success: boolean;
    imageUrl: string;
    name: string;
    category: string;
    x: number;
    y: number;
    width: number;
    height: number;
  }> {
    const res = await fetch(`${API_BASE}/room/extract-object`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, polygon, label, category }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Object extraction failed' }));
      throw new Error(err.detail || 'Extraction failed');
    }
    return res.json();
  },

  async updateMask(
    projectId: string,
    objectId: string,
    polygon: [number, number][]
  ): Promise<RoomAnalysis> {
    const res = await fetch(`${API_BASE}/room/update-mask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, objectId, polygon }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Failed to update mask' }));
      throw new Error(err.detail || 'Update mask failed');
    }
    return res.json();
  },

  async classifyObject(file: File): Promise<{
    category: ObjectCategory;
    name: string;
    confidence: number;
    imageUrl: string;
  }> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_BASE}/objects/classify`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Failed to classify object' }));
      throw new Error(err.detail || 'Classification failed');
    }
    return res.json();
  },

  async getRecommendations(params: {
    projectId: string;
    category: string;
    width: number;
    height: number;
  }): Promise<PlacementRecommendation[]> {
    const res = await fetch(`${API_BASE}/recommendations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Failed to compute recommendations' }));
      throw new Error(err.detail || 'Recommendation failed');
    }
    return res.json();
  },

  async sendAssistantChat(payload: {
    projectId: string;
    message: string;
    context: any;
  }): Promise<{ reply: string; action?: any }> {
    const res = await fetch(`${API_BASE}/assistant/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Assistant response failed' }));
      throw new Error(err.detail || 'Assistant failed');
    }
    return res.json();
  },

  async generateDesign(payload: {
    projectId: string;
    prompt?: string;
    style?: string;
    canvasSnapshot?: string; // Base64 data URL
    objects: any[];
  }): Promise<GenerationResult> {
    const res = await fetch(`${API_BASE}/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Image generation failed' }));
      throw new Error(err.detail || 'Generation failed');
    }
    return res.json();
  },
};
