import React from 'react';
import {
  Lightbulb,
  Sliders,
  Compass,
  Layers,
  Sparkles,
  Move,
  Maximize,
  RotateCw,
  Sun,
  Eye,
  CheckCircle2,
  Edit3,
  Eraser,
  Scissors,
  Check,
  X,
  Trash2,
  Box,
  Plus,
  Minus,
  Wand2,
} from 'lucide-react';
import { useEditorStore } from '../../stores/useEditorStore';
import { COLOR_TEMPERATURE_PRESETS, kelvinToRgb } from '../../utils/colorTemperature';
import { api } from '../../services/api';
import { WallCustomizerPanel } from './WallCustomizerPanel';

export const RightPropertiesPanel: React.FC = () => {
  const {
    selectedObjectId,
    objects,
    updateObject,
    updateLightConfig,
    bringForward,
    sendBackward,
    duplicateObject,
    removeObject,
    setRecommendations,
    setIsRecommending,
    isRecommending,
    roomAnalysis,
    projectId,
    selectedCVObjectId,
    selectCVObject,
    isEditingMask,
    activeEditObjectId,
    startEditingMask,
    cancelEditingMask,
    commitEditedMask,
    inpaintRemoveObject,
    extractObjectToLayer,
    isRefiningWithSAM,
    setIsRefiningWithSAM,
    samPositivePoints,
    samNegativePoints,
    applySamRefinement,
    clearSamPoints,
  } = useEditorStore();

  const selectedObject = objects.find((o) => o.id === selectedObjectId);
  const selectedCVObj = roomAnalysis?.objects.find((o) => o.id === selectedCVObjectId);

  // Trigger furniture placement recommendation algorithm
  const handleGetRecommendations = async () => {
    if (!selectedObject) return;
    try {
      setIsRecommending(true);
      const recs = await api.getRecommendations({
        projectId,
        category: selectedObject.category,
        width: selectedObject.width,
        height: selectedObject.height,
      });
      // Attach objectId to recs
      const targetedRecs = recs.map((r) => ({ ...r, objectId: selectedObject.id }));
      setRecommendations(targetedRecs);
    } catch (err: any) {
      console.error(err);
      setIsRecommending(false);
      alert('Could not compute placement recommendations: ' + (err.message || ''));
    }
  };

  if (!selectedObject) {
    if (selectedCVObj) {
      const isEditingThis = isEditingMask && activeEditObjectId === selectedCVObj.id;
      return (
        <aside className="w-80 bg-[#202020] border-l border-[#333333] flex flex-col h-full overflow-y-auto select-none">
          {/* Header */}
          <div className="p-3 border-b border-[#333333] bg-[#181818]/80 flex items-center justify-between">
            <div className="flex items-center gap-2 truncate">
              <span
                className="w-3 h-3 rounded-full flex-shrink-0"
                style={{ backgroundColor: selectedCVObj.color || '#8B5CF6' }}
              />
              <span className="text-xs font-semibold text-[#F5F5F5] truncate">
                {selectedCVObj.label}
              </span>
            </div>
            <button
              onClick={() => selectCVObject(null)}
              className="text-[#A1A1AA] hover:text-white p-1 rounded hover:bg-[#292929]"
              title="Deselect"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-3.5 space-y-4 flex-1">
            {/* Object Metadata Badges */}
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2 bg-[#181818] rounded border border-[#333333]">
                <span className="text-[10px] text-[#A1A1AA] block">Category</span>
                <span className="text-[#F5F5F5] font-medium capitalize">{selectedCVObj.category}</span>
              </div>
              <div className="p-2 bg-[#181818] rounded border border-[#333333]">
                <span className="text-[10px] text-[#A1A1AA] block">Surface</span>
                <span className="text-[#F5F5F5] font-medium capitalize">{selectedCVObj.surface} Plane</span>
              </div>
              <div className="p-2 bg-[#181818] rounded border border-[#333333]">
                <span className="text-[10px] text-[#A1A1AA] block">Mask Coverage</span>
                <span className="text-[#F5F5F5] font-medium">{selectedCVObj.areaPercentage}% room</span>
              </div>
              <div className="p-2 bg-[#181818] rounded border border-[#333333]">
                <span className="text-[10px] text-[#A1A1AA] block">Polygon Vertices</span>
                <span className="text-[#F5F5F5] font-medium font-mono">{selectedCVObj.polygon?.length || 0} pts</span>
              </div>
            </div>

            {/* SECTION 1: MANUAL MASK EDITING */}
            <div className="p-3 bg-[#181818] border border-accent/40 rounded-md space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F5F5F5] flex items-center gap-1.5">
                  <Edit3 className="w-3.5 h-3.5 text-accent" />
                  Manual Mask Precision
                </span>
                <span className="text-[9px] text-accent font-mono">Vector Outline</span>
              </div>

              {isEditingThis ? (
                <div className="space-y-2">
                  <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                    Interactive anchor points active. Drag vertices on the canvas to refine contour. Double-click points to delete. Click line midpoints to add vertices.
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => commitEditedMask(selectedCVObj.id)}
                      className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-semibold flex items-center justify-center gap-1.5 shadow-md transition-all hover:scale-102"
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Save Mask</span>
                    </button>
                    <button
                      onClick={cancelEditingMask}
                      className="px-3 py-1.5 bg-[#252525] hover:bg-[#333333] text-[#A1A1AA] hover:text-white rounded text-xs transition-all"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                    Adjust the AI-generated polygon outline manually to perfectly contour your furniture.
                  </p>
                  <button
                    onClick={() => startEditingMask(selectedCVObj.id)}
                    className="w-full py-1.5 bg-accent/20 hover:bg-accent/30 text-accent border border-accent/40 rounded text-xs font-medium flex items-center justify-center gap-1.5 transition-all hover:scale-102"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit Mask Vertices on Canvas</span>
                  </button>
                </div>
              )}
            </div>

            {/* SECTION 1.5: SAM 2.1 NEURAL POINT-PROMPT REFINEMENT */}
            <div className="p-3 bg-[#181818] border border-emerald-500/30 rounded-md space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                  <Wand2 className="w-3.5 h-3.5 text-emerald-400" />
                  SAM 2.1 Neural Refinement
                </span>
                <span className="text-[9px] text-emerald-400 font-mono">Point Prompts</span>
              </div>
              <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                Refine mask boundaries using Segment Anything point prompts.
              </p>

              {isRefiningWithSAM ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] bg-[#121212] p-2 rounded border border-[#2A2A2E]">
                    <span className="flex items-center gap-1 text-emerald-400">
                      <Plus className="w-3 h-3" /> {samPositivePoints.length} Include
                    </span>
                    <span className="flex items-center gap-1 text-red-400">
                      <Minus className="w-3 h-3" /> {samNegativePoints.length} Exclude
                    </span>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => applySamRefinement(selectedCVObj.id)}
                      disabled={samPositivePoints.length === 0 && samNegativePoints.length === 0}
                      className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded text-xs font-semibold flex items-center justify-center gap-1 shadow-md transition-all"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Apply SAM Mask</span>
                    </button>
                    <button
                      onClick={clearSamPoints}
                      className="px-2 py-1.5 bg-[#252525] hover:bg-[#333333] text-[#A1A1AA] hover:text-white rounded text-xs"
                      title="Clear points"
                    >
                      Clear
                    </button>
                    <button
                      onClick={() => setIsRefiningWithSAM(false)}
                      className="px-2 py-1.5 bg-[#252525] hover:bg-[#333333] text-[#A1A1AA] hover:text-white rounded text-xs"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setIsRefiningWithSAM(true)}
                  className="w-full py-1.5 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 rounded text-xs font-medium flex items-center justify-center gap-1.5 transition-all hover:scale-102"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Start SAM Point Refinement</span>
                </button>
              )}
            </div>

            {/* SECTION 2: OBJECT REMOVAL / INPAINTING */}
            <div className="p-3 bg-[#181818] border border-red-500/30 rounded-md space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-red-300 flex items-center gap-1.5">
                  <Eraser className="w-3.5 h-3.5 text-red-400" />
                  Erase & Inpaint Object
                </span>
                <span className="text-[9px] text-red-400 font-mono">CV Inpainter</span>
              </div>
              <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                Erases this object from the original photograph and reconstructs the architectural floor & wall behind it.
              </p>
              <button
                onClick={() => inpaintRemoveObject(selectedCVObj.id)}
                className="w-full py-2 bg-red-600/20 hover:bg-red-600/30 text-red-200 border border-red-500/50 rounded text-xs font-medium flex items-center justify-center gap-1.5 shadow-md transition-all hover:scale-102"
              >
                <Eraser className="w-3.5 h-3.5 text-red-400" />
                <span>Erase from Room Photo</span>
              </button>
            </div>

            {/* SECTION 3: EXTRACT CUTOUT TO CANVAS LAYER */}
            <div className="p-3 bg-[#181818] border border-blue-500/30 rounded-md space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-blue-300 flex items-center gap-1.5">
                  <Scissors className="w-3.5 h-3.5 text-blue-400" />
                  Extract as Moveable Layer
                </span>
                <span className="text-[9px] text-blue-400 font-mono">Cutout PNG</span>
              </div>
              <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                Cuts out this object using the precision mask into a transparent PNG and places it as an independent movable canvas layer.
              </p>
              <button
                onClick={() => extractObjectToLayer(selectedCVObj.id)}
                className="w-full py-2 bg-blue-600/20 hover:bg-blue-600/30 text-blue-200 border border-blue-500/50 rounded text-xs font-medium flex items-center justify-center gap-1.5 shadow-md transition-all hover:scale-102"
              >
                <Scissors className="w-3.5 h-3.5 text-blue-400" />
                <span>Extract as Canvas Layer</span>
              </button>
            </div>
          </div>
        </aside>
      );
    }

    return (
      <aside className="w-80 bg-[#202020] border-l border-[#333333] p-4 flex flex-col justify-between overflow-y-auto select-none">
        <div className="space-y-5">
          {/* Wall Finishes & Wallpaper Studio */}
          <WallCustomizerPanel />

          {/* Spatial Metadata */}
          {roomAnalysis && (
            <div className="p-3 bg-[#181818] border border-[#333333] rounded-md space-y-2">
              <span className="text-xs font-semibold text-[#F5F5F5] flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-accent" />
                Room Spatial Summary
              </span>
              <div className="text-[11px] text-[#A1A1AA] space-y-1">
                <div>Dimensions: {roomAnalysis.width} × {roomAnalysis.height} px</div>
                <div>Surfaces Identified: {roomAnalysis.surfaces.length}</div>
                <div>Objects Segmented: {roomAnalysis.objects.length}</div>
                {roomAnalysis.planes && roomAnalysis.planes.length > 0 && (
                  <div className="pt-1 border-t border-[#292929]">
                    <div className="text-[10px] text-accent font-medium mb-1 flex items-center gap-1">
                      <Box className="w-3 h-3" /> 3D Architectural Planes ({roomAnalysis.planes.length}):
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {roomAnalysis.planes.map((p) => (
                        <span
                          key={p.id}
                          className="text-[9px] px-1.5 py-0.5 rounded border"
                          style={{
                            backgroundColor: `${p.color}15`,
                            borderColor: `${p.color}40`,
                            color: p.color,
                          }}
                        >
                          {p.label}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="text-[10px] text-[#A1A1AA]/60 text-center pt-4">
          LumaSpace Studio v1.0 • 2.5D Spatial Engine
        </div>
      </aside>
    );
  }

  const isLight = !!selectedObject.lightConfig;

  return (
    <aside className="w-72 bg-[#202020] border-l border-[#333333] flex flex-col h-full overflow-y-auto select-none">
      {/* Object Header */}
      <div className="p-3 border-b border-[#333333] bg-[#181818]/60 flex items-center justify-between">
        <div className="truncate">
          <input
            type="text"
            value={selectedObject.name}
            onChange={(e) => updateObject(selectedObject.id, { name: e.target.value })}
            className="bg-transparent text-xs font-semibold text-[#F5F5F5] outline-none border-b border-transparent focus:border-accent w-full"
          />
          <span className="text-[10px] text-accent uppercase font-mono tracking-wider">
            {selectedObject.category.replace('_', ' ')}
          </span>
        </div>
      </div>

      <div className="p-4 space-y-5 flex-1">
        {/* Transform & Geometry */}
        <div className="space-y-3">
          <span className="text-[11px] uppercase tracking-wider text-[#A1A1AA] font-semibold flex items-center gap-1">
            <Move className="w-3.5 h-3.5 text-accent" />
            Transform
          </span>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-[#181818] border border-[#333333] rounded px-2 py-1 flex items-center justify-between">
              <span className="text-[#A1A1AA]">X</span>
              <span className="font-mono text-[#F5F5F5]">{Math.round(selectedObject.x)}</span>
            </div>
            <div className="bg-[#181818] border border-[#333333] rounded px-2 py-1 flex items-center justify-between">
              <span className="text-[#A1A1AA]">Y</span>
              <span className="font-mono text-[#F5F5F5]">{Math.round(selectedObject.y)}</span>
            </div>
            <div className="bg-[#181818] border border-[#333333] rounded px-2 py-1 flex items-center justify-between">
              <span className="text-[#A1A1AA]">W</span>
              <span className="font-mono text-[#F5F5F5]">{Math.round(selectedObject.width)}</span>
            </div>
            <div className="bg-[#181818] border border-[#333333] rounded px-2 py-1 flex items-center justify-between">
              <span className="text-[#A1A1AA]">H</span>
              <span className="font-mono text-[#F5F5F5]">{Math.round(selectedObject.height)}</span>
            </div>
          </div>

          {/* Rotation Slider */}
          <div>
            <div className="flex justify-between text-[11px] text-[#A1A1AA] mb-1">
              <span>Rotation</span>
              <span className="font-mono">{Math.round(selectedObject.rotation)}°</span>
            </div>
            <input
              type="range"
              min="0"
              max="360"
              value={selectedObject.rotation}
              onChange={(e) => updateObject(selectedObject.id, { rotation: Number(e.target.value) })}
              className="w-full"
            />
          </div>

          {/* Opacity Slider */}
          <div>
            <div className="flex justify-between text-[11px] text-[#A1A1AA] mb-1">
              <span>Opacity</span>
              <span className="font-mono">{Math.round(selectedObject.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="1"
              step="0.05"
              value={selectedObject.opacity}
              onChange={(e) => updateObject(selectedObject.id, { opacity: Number(e.target.value) })}
              className="w-full"
            />
          </div>

          {/* Relative Depth (0 = foreground / camera, 1 = back wall) */}
          <div>
            <div className="flex justify-between text-[11px] text-[#A1A1AA] mb-1">
              <span>Relative Depth (2.5D Occlusion)</span>
              <span className="font-mono">{Math.round(selectedObject.relativeDepth * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.05"
              max="0.95"
              step="0.05"
              value={selectedObject.relativeDepth}
              onChange={(e) => updateObject(selectedObject.id, { relativeDepth: Number(e.target.value) })}
              className="w-full"
            />
          </div>
        </div>

        {/* LIGHTING CONTROLS (If object is a light source) */}
        {isLight && selectedObject.lightConfig && (
          <div className="pt-3 border-t border-[#333333] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider text-[#A1A1AA] font-semibold flex items-center gap-1">
                <Sun className="w-3.5 h-3.5 text-accent" />
                Light Simulation
              </span>
              <label className="flex items-center gap-1.5 text-xs text-[#F5F5F5] cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedObject.lightConfig.enabled}
                  onChange={(e) =>
                    updateLightConfig(selectedObject.id, { enabled: e.target.checked })
                  }
                  className="accent-accent"
                />
                <span>On</span>
              </label>
            </div>

            {/* Intensity */}
            <div>
              <div className="flex justify-between text-[11px] text-[#A1A1AA] mb-1">
                <span>Intensity</span>
                <span className="font-mono">{selectedObject.lightConfig.intensity}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={selectedObject.lightConfig.intensity}
                onChange={(e) =>
                  updateLightConfig(selectedObject.id, { intensity: Number(e.target.value) })
                }
                className="w-full"
              />
            </div>

            {/* Color Temperature (Kelvin) */}
            <div>
              <div className="flex justify-between text-[11px] text-[#A1A1AA] mb-1">
                <span>Color Temperature</span>
                <span className="font-mono">{selectedObject.lightConfig.temperature}K</span>
              </div>
              <input
                type="range"
                min="2700"
                max="6500"
                step="50"
                value={selectedObject.lightConfig.temperature}
                onChange={(e) =>
                  updateLightConfig(selectedObject.id, { temperature: Number(e.target.value) })
                }
                className="w-full"
              />
              {/* Presets */}
              <div className="grid grid-cols-2 gap-1 mt-2">
                {COLOR_TEMPERATURE_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    onClick={() =>
                      updateLightConfig(selectedObject.id, { temperature: preset.kelvin })
                    }
                    className={`px-1.5 py-1 text-[10px] rounded border text-left transition-colors ${
                      selectedObject.lightConfig?.temperature === preset.kelvin
                        ? 'border-accent bg-accent/20 text-[#F5F5F5]'
                        : 'border-[#333333] bg-[#181818] text-[#A1A1AA] hover:text-[#F5F5F5]'
                    }`}
                  >
                    <div className="font-medium truncate">{preset.name}</div>
                    <div className="text-[9px] text-[#A1A1AA]">{preset.kelvin}K</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Light Color Picker */}
            <div>
              <div className="flex justify-between text-[11px] text-[#A1A1AA] mb-1">
                <span>Custom Light Tint</span>
                <span className="font-mono uppercase">{selectedObject.lightConfig.color}</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={selectedObject.lightConfig.color}
                  onChange={(e) =>
                    updateLightConfig(selectedObject.id, { color: e.target.value })
                  }
                  className="w-8 h-8 rounded border border-[#333333] bg-transparent cursor-pointer p-0"
                />
                <span className="text-[11px] text-[#A1A1AA]">Override Kelvin Tint</span>
              </div>
            </div>

            {/* Beam Spread */}
            <div>
              <div className="flex justify-between text-[11px] text-[#A1A1AA] mb-1">
                <span>Beam Spread</span>
                <span className="font-mono">{selectedObject.lightConfig.beamSpread}°</span>
              </div>
              <input
                type="range"
                min="15"
                max="180"
                value={selectedObject.lightConfig.beamSpread}
                onChange={(e) =>
                  updateLightConfig(selectedObject.id, { beamSpread: Number(e.target.value) })
                }
                className="w-full"
              />
            </div>

            {/* Direction */}
            <div>
              <div className="flex justify-between text-[11px] text-[#A1A1AA] mb-1">
                <span>Light Direction</span>
                <span className="font-mono">{selectedObject.lightConfig.direction}°</span>
              </div>
              <input
                type="range"
                min="0"
                max="360"
                value={selectedObject.lightConfig.direction}
                onChange={(e) =>
                  updateLightConfig(selectedObject.id, { direction: Number(e.target.value) })
                }
                className="w-full"
              />
            </div>
          </div>
        )}

        {/* Heuristic Furniture Placement Recommendation */}
        {!isLight && (
          <div className="pt-3 border-t border-[#333333] space-y-2">
            <span className="text-[11px] uppercase tracking-wider text-[#A1A1AA] font-semibold flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-accent" />
              Intelligent Placement
            </span>
            <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
              Analyze room boundaries, obstacles, and depth to compute optimal positions.
            </p>
            <button
              onClick={handleGetRecommendations}
              disabled={isRecommending}
              className="w-full py-1.5 px-3 bg-accent/20 hover:bg-accent/30 border border-accent/60 rounded text-xs font-medium text-accent transition-colors flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isRecommending ? 'Analyzing Space...' : 'Find Best Positions'}</span>
            </button>
          </div>
        )}

        {/* Layer Stacking & Duplicate */}
        <div className="pt-3 border-t border-[#333333] space-y-2">
          <span className="text-[11px] uppercase tracking-wider text-[#A1A1AA] font-semibold flex items-center gap-1">
            <Layers className="w-3.5 h-3.5 text-accent" />
            Layer Stacking
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => bringForward(selectedObject.id)}
              className="py-1 px-2 bg-[#292929] hover:bg-[#333333] border border-[#333333] rounded text-xs text-[#F5F5F5] transition-colors"
            >
              Bring Forward
            </button>
            <button
              onClick={() => sendBackward(selectedObject.id)}
              className="py-1 px-2 bg-[#292929] hover:bg-[#333333] border border-[#333333] rounded text-xs text-[#F5F5F5] transition-colors"
            >
              Send Backward
            </button>
            <button
              onClick={() => duplicateObject(selectedObject.id)}
              className="py-1 px-2 bg-[#292929] hover:bg-[#333333] border border-[#333333] rounded text-xs text-[#F5F5F5] transition-colors"
            >
              Duplicate
            </button>
            <button
              onClick={() => removeObject(selectedObject.id)}
              className="py-1 px-2 bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 rounded text-xs text-red-300 transition-colors"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
