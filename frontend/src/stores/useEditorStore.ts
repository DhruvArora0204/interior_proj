import { create } from 'zustand';
import {
  CanvasObject,
  RoomAnalysis,
  SurfaceType,
  PlacementRecommendation,
  ChatMessage,
  GenerationResult,
  LightConfig,
  ObjectCategory,
  WallConfig,
  CanvasViewMode,
} from '../types';
import { kelvinToRgb } from '../utils/colorTemperature';
import { api } from '../services/api';

interface HistoryState {
  past: CanvasObject[][];
  future: CanvasObject[][];
}

interface EditorState {
  projectId: string;
  projectName: string;
  
  // Room base layer & analysis
  roomImageUrl: string | null;
  roomDimensions: { width: number; height: number };
  roomAnalysis: RoomAnalysis | null;
  isAnalyzing: boolean;
  analysisProgress: number;
  analysisStep: string;
  
  // Canvas objects
  objects: CanvasObject[];
  selectedObjectId: string | null;
  hoveredObjectId: string | null;
  
  // Viewport / Navigation
  zoom: number;
  pan: { x: number; y: number };
  activeTool: 'select' | 'hand' | 'surface' | 'lighting';
  viewMode: CanvasViewMode;
  setViewMode: (mode: CanvasViewMode) => void;
  
  // Visual Overlays / Toggles
  showSurfaces: boolean;
  showDepth: boolean;
  showEdges: boolean;
  showObjects: boolean;
  showLighting: boolean;
  showGuides: boolean;
  surfaceFilter: SurfaceType | null;
  selectedCVObjectId: string | null;
  hoveredCVObjectId: string | null;

  // Manual Mask & Polygon Editing
  isEditingMask: boolean;
  editingPolygon: [number, number][] | null;
  activeEditObjectId: string | null;
  startEditingMask: (objectId: string) => void;
  cancelEditingMask: () => void;
  updateEditingPoint: (index: number, x: number, y: number) => void;
  addEditingPoint: (index: number, x: number, y: number) => void;
  removeEditingPoint: (index: number) => void;
  moveEditingPolygon: (dx: number, dy: number) => void;
  commitEditedMask: (objectId: string) => Promise<void>;
  inpaintRemoveObject: (objectId: string) => Promise<void>;
  extractObjectToLayer: (objectId: string) => Promise<void>;

  // SAM 2.1 Point-Prompt Interactive Refinement
  isRefiningWithSAM: boolean;
  samPositivePoints: [number, number][];
  samNegativePoints: [number, number][];
  setIsRefiningWithSAM: (active: boolean) => void;
  addSamPoint: (pt: [number, number], isPositive: boolean) => void;
  clearSamPoints: () => void;
  applySamRefinement: (objectId: string) => Promise<void>;
  
  // Wall Finishes & Wallpaper
  wallConfig: WallConfig;
  setWallColor: (color: string) => void;
  setWallpaper: (url: string, name?: string) => void;
  updateWallConfig: (updates: Partial<WallConfig>) => void;
  resetWallConfig: () => void;
  
  // Recommendations
  recommendations: PlacementRecommendation[];
  activeRecommendationId: string | null;
  isRecommending: boolean;
  
  // Undo / Redo
  history: HistoryState;
  
  // AI Assistant
  isAssistantOpen: boolean;
  assistantMessages: ChatMessage[];
  isAssistantThinking: boolean;
  
  // Generation
  isGenerateModalOpen: boolean;
  isGenerating: boolean;
  generationResult: GenerationResult | null;
  
  // Actions
  setProjectName: (name: string) => void;
  setRoomImage: (url: string, width: number, height: number, projectId?: string) => void;
  setRoomAnalysis: (analysis: RoomAnalysis | null) => void;
  setIsAnalyzing: (isAnalyzing: boolean, step?: string, progress?: number) => void;
  
  addObject: (obj: Omit<CanvasObject, 'id' | 'zIndex'>) => string;
  updateObject: (id: string, updates: Partial<CanvasObject>) => void;
  removeObject: (id: string) => void;
  duplicateObject: (id: string) => void;
  bringForward: (id: string) => void;
  sendBackward: (id: string) => void;
  selectObject: (id: string | null) => void;
  setHoveredObject: (id: string | null) => void;
  
  updateLightConfig: (objectId: string, updates: Partial<LightConfig>) => void;
  
  setZoom: (zoom: number | ((prev: number) => number)) => void;
  setPan: (pan: { x: number; y: number } | ((prev: { x: number; y: number }) => { x: number; y: number })) => void;
  resetView: () => void;
  setActiveTool: (tool: 'select' | 'hand' | 'surface' | 'lighting') => void;
  
  setToggle: (toggle: 'showSurfaces' | 'showDepth' | 'showEdges' | 'showObjects' | 'showLighting' | 'showGuides', value?: boolean) => void;
  setSurfaceFilter: (filter: SurfaceType | null) => void;
  selectCVObject: (id: string | null) => void;
  setHoveredCVObject: (id: string | null) => void;
  
  setRecommendations: (recs: PlacementRecommendation[]) => void;
  setActiveRecommendation: (id: string | null) => void;
  applyRecommendation: (rec: PlacementRecommendation) => void;
  setIsRecommending: (is: boolean) => void;
  
  undo: () => void;
  redo: () => void;
  pushHistory: () => void;
  
  setAssistantOpen: (open: boolean) => void;
  addAssistantMessage: (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => void;
  setAssistantThinking: (thinking: boolean) => void;
  updateAssistantActionStatus: (messageId: string, status: 'accepted' | 'rejected') => void;
  
  setGenerateModalOpen: (open: boolean) => void;
  setIsGenerating: (is: boolean) => void;
  setGenerationResult: (result: GenerationResult | null) => void;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  projectId: 'proj_' + Math.random().toString(36).substring(2, 9),
  projectName: 'Modern Living Space',
  
  roomImageUrl: null,
  roomDimensions: { width: 1200, height: 800 },
  roomAnalysis: null,
  isAnalyzing: false,
  analysisProgress: 0,
  analysisStep: '',
  
  objects: [],
  selectedObjectId: null,
  hoveredObjectId: null,
  
  zoom: 1,
  pan: { x: 0, y: 0 },
  activeTool: 'select',
  viewMode: '2d',
  isRefiningWithSAM: false,
  samPositivePoints: [],
  samNegativePoints: [],
  
  showSurfaces: false,
  showDepth: false,
  showEdges: false,
  showObjects: true,
  showLighting: true,
  showGuides: true,
  surfaceFilter: null,
  selectedCVObjectId: null,
  hoveredCVObjectId: null,
  isEditingMask: false,
  editingPolygon: null,
  activeEditObjectId: null,
  
  wallConfig: {
    type: 'none',
    color: '#9BAA95',
    wallpaperUrl: undefined,
    wallpaperName: undefined,
    blendMode: 'multiply',
    opacity: 0.85,
    patternScale: 180,
  },
  
  recommendations: [],
  activeRecommendationId: null,
  isRecommending: false,
  
  history: {
    past: [],
    future: [],
  },
  
  isAssistantOpen: false,
  assistantMessages: [
    {
      id: 'init-1',
      role: 'assistant',
      content: 'Welcome to **LumaSpace**! Upload a room photo to begin spatial analysis, or ask me for lighting and layout advice.',
      timestamp: Date.now(),
    },
  ],
  isAssistantThinking: false,
  
  isGenerateModalOpen: false,
  isGenerating: false,
  generationResult: null,

  setProjectName: (name) => set({ projectName: name }),

  setRoomImage: (url, width, height, projectId) => {
    const availW = typeof window !== 'undefined' ? Math.max(400, window.innerWidth - 600) : 900;
    const availH = typeof window !== 'undefined' ? Math.max(300, window.innerHeight - 120) : 600;
    const fitZoom = Math.min(availW / width, availH / height, 1);
    const urlMatch = url.match(/(proj_[a-zA-Z0-9]+)/);
    const resolvedProjectId = projectId || (urlMatch ? urlMatch[1] : get().projectId);

    set({
      projectId: resolvedProjectId,
      roomImageUrl: url,
      roomDimensions: { width, height },
      zoom: Number(Math.max(0.15, fitZoom).toFixed(2)),
      pan: { x: 0, y: 0 },
    });
  },

  setRoomAnalysis: (analysis) => {
    const resolvedId = analysis?.id || get().projectId;
    set({
      roomAnalysis: analysis,
      isAnalyzing: false,
      projectId: resolvedId,
    });
  },

  setIsAnalyzing: (isAnalyzing, step = '', progress = 0) =>
    set({ isAnalyzing, analysisStep: step, analysisProgress: progress }),

  pushHistory: () => {
    const { objects, history } = get();
    set({
      history: {
        past: [...history.past.slice(-25), JSON.parse(JSON.stringify(objects))],
        future: [],
      },
    });
  },

  addObject: (objData) => {
    get().pushHistory();
    const id = 'obj_' + Math.random().toString(36).substring(2, 9);
    const zIndex = get().objects.length + 1;
    
    // Auto-create default light configuration if object is classified as a light source
    const isLight = objData.category.includes('light') || objData.category.includes('lamp');
    let lightConfig: LightConfig | undefined = undefined;
    
    if (isLight) {
      const kelvin = 3000;
      lightConfig = {
        enabled: true,
        type: objData.category as any,
        intensity: 75,
        temperature: kelvin,
        color: kelvinToRgb(kelvin).hex,
        beamSpread: objData.category === 'ceiling_light' ? 120 : objData.category === 'spotlight' ? 45 : 90,
        direction: 0, // downward
        attenuation: 1.2,
      };
    }

    const newObject: CanvasObject = {
      ...objData,
      id,
      zIndex,
      relativeDepth: objData.relativeDepth ?? 0.5,
      lightConfig,
    };

    set((state) => ({
      objects: [...state.objects, newObject],
      selectedObjectId: id,
    }));

    return id;
  },

  updateObject: (id, updates) => {
    set((state) => ({
      objects: state.objects.map((obj) => (obj.id === id ? { ...obj, ...updates } : obj)),
    }));
  },

  removeObject: (id) => {
    get().pushHistory();
    set((state) => ({
      objects: state.objects.filter((obj) => obj.id !== id),
      selectedObjectId: state.selectedObjectId === id ? null : state.selectedObjectId,
    }));
  },

  duplicateObject: (id) => {
    const target = get().objects.find((obj) => obj.id === id);
    if (!target) return;
    get().pushHistory();
    const newId = 'obj_' + Math.random().toString(36).substring(2, 9);
    const duplicated: CanvasObject = {
      ...JSON.parse(JSON.stringify(target)),
      id: newId,
      name: `${target.name} (Copy)`,
      x: target.x + 24,
      y: target.y + 24,
      zIndex: get().objects.length + 1,
    };
    set((state) => ({
      objects: [...state.objects, duplicated],
      selectedObjectId: newId,
    }));
  },

  bringForward: (id) => {
    const { objects } = get();
    const index = objects.findIndex((o) => o.id === id);
    if (index === -1 || index === objects.length - 1) return;
    get().pushHistory();
    const newObjects = [...objects];
    const temp = newObjects[index];
    newObjects[index] = newObjects[index + 1];
    newObjects[index + 1] = temp;
    // Re-index zIndices
    newObjects.forEach((o, i) => (o.zIndex = i + 1));
    set({ objects: newObjects });
  },

  sendBackward: (id) => {
    const { objects } = get();
    const index = objects.findIndex((o) => o.id === id);
    if (index <= 0) return;
    get().pushHistory();
    const newObjects = [...objects];
    const temp = newObjects[index];
    newObjects[index] = newObjects[index - 1];
    newObjects[index - 1] = temp;
    newObjects.forEach((o, i) => (o.zIndex = i + 1));
    set({ objects: newObjects });
  },

  selectObject: (id) => set({ selectedObjectId: id }),
  setHoveredObject: (id) => set({ hoveredObjectId: id }),

  updateLightConfig: (objectId, updates) => {
    set((state) => ({
      objects: state.objects.map((obj) => {
        if (obj.id !== objectId || !obj.lightConfig) return obj;
        const newLight = { ...obj.lightConfig, ...updates };
        if (updates.temperature && !updates.color) {
          newLight.color = kelvinToRgb(updates.temperature).hex;
        }
        return { ...obj, lightConfig: newLight };
      }),
    }));
  },

  setZoom: (zoom) =>
    set((state) => ({
      zoom: typeof zoom === 'function' ? Math.max(0.2, Math.min(3, zoom(state.zoom))) : Math.max(0.2, Math.min(3, zoom)),
    })),

  setPan: (pan) =>
    set((state) => ({
      pan: typeof pan === 'function' ? pan(state.pan) : pan,
    })),

  resetView: () => {
    const { roomDimensions } = get();
    const availW = typeof window !== 'undefined' ? Math.max(400, window.innerWidth - 600) : 900;
    const availH = typeof window !== 'undefined' ? Math.max(300, window.innerHeight - 120) : 600;
    const fitZoom = Math.min(availW / roomDimensions.width, availH / roomDimensions.height, 1);
    set({ zoom: Number(Math.max(0.15, fitZoom).toFixed(2)), pan: { x: 0, y: 0 } });
  },

  setActiveTool: (tool) => set({ activeTool: tool }),

  setViewMode: (viewMode) => set({ viewMode }),

  setIsRefiningWithSAM: (active) =>
    set({ isRefiningWithSAM: active, samPositivePoints: [], samNegativePoints: [] }),

  addSamPoint: (pt, isPositive) =>
    set((state) => ({
      samPositivePoints: isPositive ? [...state.samPositivePoints, pt] : state.samPositivePoints,
      samNegativePoints: !isPositive ? [...state.samNegativePoints, pt] : state.samNegativePoints,
    })),

  clearSamPoints: () => set({ samPositivePoints: [], samNegativePoints: [] }),

  applySamRefinement: async (objectId: string) => {
    const { projectId, roomAnalysis, samPositivePoints, samNegativePoints, roomImageUrl } = get();
    if (!roomAnalysis) return;
    const targetObj = roomAnalysis.objects.find((o) => o.id === objectId);
    if (!targetObj) return;

    const urlMatch = roomImageUrl?.match(/(proj_[a-zA-Z0-9]+)/);
    const resolvedProjectId = (urlMatch ? urlMatch[1] : (projectId || roomAnalysis?.id || '')).replace(/^analysis_/, '');

    try {
      get().setIsAnalyzing(true, 'Refining mask with SAM neural prompt...', 50);
      const res = await api.refineMask(
        resolvedProjectId,
        objectId,
        targetObj.bbox,
        samPositivePoints,
        samNegativePoints
      );

      if (res.success && res.polygon) {
        const updatedObjects = roomAnalysis.objects.map((o) => {
          if (o.id === objectId) {
            return {
              ...o,
              polygon: res.polygon,
              bbox: res.bbox,
            };
          }
          return o;
        });

        set({
          roomAnalysis: { ...roomAnalysis, objects: updatedObjects },
          editingPolygon: res.polygon,
          samPositivePoints: [],
          samNegativePoints: [],
          isRefiningWithSAM: false,
        });
      }
      get().setIsAnalyzing(false);
    } catch (err: any) {
      console.error('[SAM Refinement Error]', err);
      get().setIsAnalyzing(false);
      alert('Could not refine mask: ' + (err.message || ''));
    }
  },

  setToggle: (toggle, value) =>
    set((state) => ({
      [toggle]: value !== undefined ? value : !state[toggle],
    })),

  setSurfaceFilter: (filter) => set({ surfaceFilter: filter }),
  selectCVObject: (id) => set({ selectedCVObjectId: id }),
  setHoveredCVObject: (id) => set({ hoveredCVObjectId: id }),

  setWallColor: (color) =>
    set((state) => ({
      wallConfig: {
        ...state.wallConfig,
        type: 'color',
        color,
      },
    })),

  setWallpaper: (url, name) =>
    set((state) => ({
      wallConfig: {
        ...state.wallConfig,
        type: 'wallpaper',
        wallpaperUrl: url,
        wallpaperName: name,
      },
    })),

  updateWallConfig: (updates) =>
    set((state) => ({
      wallConfig: {
        ...state.wallConfig,
        ...updates,
      },
    })),

  resetWallConfig: () =>
    set((state) => ({
      wallConfig: {
        ...state.wallConfig,
        type: 'none',
      },
    })),

  startEditingMask: (objectId: string) => {
    const { roomAnalysis } = get();
    const obj = roomAnalysis?.objects.find((o) => o.id === objectId);
    if (obj) {
      let poly = obj.polygon;
      if (!poly || poly.length < 3) {
        const [x, y, w, h] = obj.bbox;
        poly = [
          [x, y],
          [x + w, y],
          [x + w, y + h],
          [x, y + h],
        ];
      }
      set({
        isEditingMask: true,
        showObjects: true,
        selectedCVObjectId: objectId,
        activeEditObjectId: objectId,
        editingPolygon: JSON.parse(JSON.stringify(poly)),
      });
    }
  },

  cancelEditingMask: () => {
    set({
      isEditingMask: false,
      activeEditObjectId: null,
      editingPolygon: null,
    });
  },

  updateEditingPoint: (index: number, x: number, y: number) => {
    const { editingPolygon } = get();
    if (!editingPolygon || index < 0 || index >= editingPolygon.length) return;
    const updated = [...editingPolygon];
    updated[index] = [Math.round(x), Math.round(y)];
    set({ editingPolygon: updated });
  },

  addEditingPoint: (index: number, x: number, y: number) => {
    const { editingPolygon } = get();
    if (!editingPolygon) return;
    const updated = [...editingPolygon];
    updated.splice(index + 1, 0, [Math.round(x), Math.round(y)]);
    set({ editingPolygon: updated });
  },

  removeEditingPoint: (index: number) => {
    const { editingPolygon } = get();
    if (!editingPolygon || editingPolygon.length <= 3) return;
    const updated = editingPolygon.filter((_, i) => i !== index);
    set({ editingPolygon: updated });
  },

  moveEditingPolygon: (dx: number, dy: number) => {
    const { editingPolygon } = get();
    if (!editingPolygon || (dx === 0 && dy === 0)) return;
    const updated = editingPolygon.map(([x, y]) => [Math.round(x + dx), Math.round(y + dy)] as [number, number]);
    set({ editingPolygon: updated });
  },

  commitEditedMask: async (objectId: string) => {
    const { projectId, editingPolygon, roomAnalysis, roomImageUrl } = get();
    if (!editingPolygon || !roomAnalysis) return;

    const urlMatch = roomImageUrl?.match(/(proj_[a-zA-Z0-9]+)/);
    const resolvedProjectId = (urlMatch ? urlMatch[1] : (projectId || roomAnalysis?.id || '')).replace(/^analysis_/, '');

    try {
      const updatedObjects = roomAnalysis.objects.map((obj) => {
        if (obj.id === objectId) {
          return { ...obj, polygon: editingPolygon };
        }
        return obj;
      });
      set({
        roomAnalysis: { ...roomAnalysis, objects: updatedObjects },
        isEditingMask: false,
        activeEditObjectId: null,
      });

      const updatedAnalysis = await api.updateMask(resolvedProjectId, objectId, editingPolygon);
      set({ roomAnalysis: updatedAnalysis });
    } catch (err) {
      console.error('Commit mask error:', err);
    }
  },

  inpaintRemoveObject: async (objectId: string) => {
    const { projectId, roomAnalysis, editingPolygon, roomImageUrl } = get();
    if (!roomAnalysis) return;
    const obj = roomAnalysis.objects.find((o) => o.id === objectId);
    if (!obj) return;

    const polyToUse = editingPolygon || obj.polygon;
    if (!polyToUse || polyToUse.length < 3) return;

    const urlMatch = roomImageUrl?.match(/(proj_[a-zA-Z0-9]+)/);
    const resolvedProjectId = (urlMatch ? urlMatch[1] : (projectId || roomAnalysis?.id || '')).replace(/^analysis_/, '');

    try {
      get().setIsAnalyzing(true, 'Inpainting & erasing furniture from room...', 40);
      const res = await api.inpaintObject(resolvedProjectId, polyToUse, objectId);
      if (res.success) {
        set({
          roomImageUrl: res.imageUrl,
          roomAnalysis: res.analysis,
          selectedCVObjectId: null,
          isEditingMask: false,
          activeEditObjectId: null,
          editingPolygon: null,
        });
      }
      get().setIsAnalyzing(false);
    } catch (err: any) {
      console.error('Inpaint error:', err);
      get().setIsAnalyzing(false);
      alert('Could not remove object: ' + (err.message || ''));
    }
  },

  extractObjectToLayer: async (objectId: string) => {
    const { projectId, roomAnalysis, editingPolygon, roomImageUrl } = get();
    if (!roomAnalysis) return;
    const obj = roomAnalysis.objects.find((o) => o.id === objectId);
    if (!obj) return;

    const polyToUse = editingPolygon || obj.polygon;
    if (!polyToUse || polyToUse.length < 3) return;

    const urlMatch = roomImageUrl?.match(/(proj_[a-zA-Z0-9]+)/);
    const resolvedProjectId = (urlMatch ? urlMatch[1] : (projectId || roomAnalysis?.id || '')).replace(/^analysis_/, '');

    try {
      get().setIsAnalyzing(true, 'Extracting object as draggable cutout layer...', 45);
      const res = await api.extractObject(resolvedProjectId, polyToUse, obj.label, obj.category);
      if (res.success) {
        const newLayerId = get().addObject({
          name: res.name,
          category: (res.category as ObjectCategory) || 'furniture',
          imageUrl: res.imageUrl,
          x: res.x,
          y: res.y,
          width: res.width,
          height: res.height,
          rotation: 0,
          opacity: 1,
          isLocked: false,
          relativeDepth: obj.depthEstimate || 0.5,
        });
        if (newLayerId) {
          get().selectObject(newLayerId);
          get().selectCVObject(null);
        }
      }
      get().setIsAnalyzing(false);
    } catch (err: any) {
      console.error('Extract error:', err);
      get().setIsAnalyzing(false);
      alert('Could not extract layer: ' + (err.message || ''));
    }
  },

  setRecommendations: (recs) => set({ recommendations: recs, isRecommending: false }),
  setActiveRecommendation: (id) => set({ activeRecommendationId: id }),
  applyRecommendation: (rec) => {
    get().pushHistory();
    if (rec.objectId) {
      get().updateObject(rec.objectId, {
        x: rec.x,
        y: rec.y,
        snappedSurface: rec.snappedSurface,
      });
    }
    set({ activeRecommendationId: null });
  },
  setIsRecommending: (is) => set({ isRecommending: is }),

  undo: () => {
    const { history, objects } = get();
    if (history.past.length === 0) return;
    const previous = history.past[history.past.length - 1];
    const newPast = history.past.slice(0, -1);
    set({
      objects: previous,
      history: {
        past: newPast,
        future: [JSON.parse(JSON.stringify(objects)), ...history.future],
      },
    });
  },

  redo: () => {
    const { history, objects } = get();
    if (history.future.length === 0) return;
    const next = history.future[0];
    const newFuture = history.future.slice(1);
    set({
      objects: next,
      history: {
        past: [...history.past, JSON.parse(JSON.stringify(objects))],
        future: newFuture,
      },
    });
  },

  setAssistantOpen: (open) => set({ isAssistantOpen: open }),
  addAssistantMessage: (msg) => {
    const id = 'msg_' + Math.random().toString(36).substring(2, 9);
    set((state) => ({
      assistantMessages: [...state.assistantMessages, { ...msg, id, timestamp: Date.now() }],
    }));
  },
  setAssistantThinking: (thinking) => set({ isAssistantThinking: thinking }),
  updateAssistantActionStatus: (messageId, status) => {
    set((state) => ({
      assistantMessages: state.assistantMessages.map((m) =>
        m.id === messageId && m.action ? { ...m, action: { ...m.action, status } } : m
      ),
    }));
  },

  setGenerateModalOpen: (open) => set({ isGenerateModalOpen: open }),
  setIsGenerating: (is) => set({ isGenerating: is }),
  setGenerationResult: (result) => set({ generationResult: result, isGenerating: false }),
}));
