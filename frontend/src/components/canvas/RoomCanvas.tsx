import React, { useRef, useEffect, useState } from 'react';
import { Stage, Layer, Image as KonvaImage, Transformer, Rect, Text, Group } from 'react-konva';
import { useEditorStore } from '../../stores/useEditorStore';
import { LightingCanvasOverlay } from './LightingCanvasOverlay';
import { CanvasObject, PlacementRecommendation, SurfaceType } from '../../types';
import {
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Edit3,
  Eraser,
  Scissors,
  Check,
  X,
  RotateCcw,
  Wand2,
} from 'lucide-react';
import { api } from '../../services/api';

// Hook to load an HTML image asynchronously for Konva
function useHtmlImage(url: string | null) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!url) {
      setImage(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = url;
    img.onload = () => setImage(img);
    img.onerror = () => setImage(null);
  }, [url]);

  return image;
}

// Interactive Konva item for each added furniture or lighting object
const KonvaObjectItem: React.FC<{
  obj: CanvasObject;
  isSelected: boolean;
  onSelect: () => void;
  onChange: (newAttrs: Partial<CanvasObject>) => void;
}> = ({ obj, isSelected, onSelect, onChange }) => {
  const image = useHtmlImage(obj.imageUrl);
  const shapeRef = useRef<any>(null);
  const trRef = useRef<any>(null);

  useEffect(() => {
    if (isSelected && trRef.current && shapeRef.current) {
      trRef.current.nodes([shapeRef.current]);
      trRef.current.getLayer()?.batchDraw();
    }
  }, [isSelected, image]);

  return (
    <>
      <Group
        ref={shapeRef}
        x={obj.x}
        y={obj.y}
        width={obj.width}
        height={obj.height}
        rotation={obj.rotation}
        opacity={obj.opacity}
        draggable={!obj.isLocked}
        onClick={(e) => {
          e.cancelBubble = true;
          onSelect();
        }}
        onTap={(e) => {
          e.cancelBubble = true;
          onSelect();
        }}
        onDragStart={(e) => {
          e.cancelBubble = true;
          onSelect();
        }}
        onDragEnd={(e) => {
          onChange({
            x: Math.round(e.target.x()),
            y: Math.round(e.target.y()),
          });
        }}
        onMouseEnter={(e) => {
          const stage = e.target.getStage();
          if (stage) stage.container().style.cursor = 'move';
        }}
        onMouseLeave={(e) => {
          const stage = e.target.getStage();
          if (stage) stage.container().style.cursor = 'default';
        }}
        onTransformEnd={() => {
          const node = shapeRef.current;
          if (!node) return;
          const scaleX = node.scaleX();
          const scaleY = node.scaleY();
          node.scaleX(1);
          node.scaleY(1);
          onChange({
            x: Math.round(node.x()),
            y: Math.round(node.y()),
            width: Math.max(20, Math.round(node.width() * scaleX)),
            height: Math.max(20, Math.round(node.height() * scaleY)),
            rotation: Math.round(node.rotation()),
          });
        }}
      >
        {image ? (
          <KonvaImage
            image={image}
            width={obj.width}
            height={obj.height}
          />
        ) : (
          <Rect
            width={obj.width}
            height={obj.height}
            fill="rgba(139, 92, 246, 0.25)"
            stroke="#8B5CF6"
            strokeWidth={1.5}
            dash={[6, 4]}
            cornerRadius={4}
          />
        )}
      </Group>
      {isSelected && !obj.isLocked && (
        <Transformer
          ref={trRef}
          boundBoxFunc={(oldBox, newBox) => {
            if (newBox.width < 20 || newBox.height < 20) {
              return oldBox;
            }
            return newBox;
          }}
          anchorFill="#8B5CF6"
          anchorStroke="#FFFFFF"
          anchorSize={8}
          borderStroke="#8B5CF6"
          borderStrokeWidth={1.5}
        />
      )}
    </>
  );
};

export const RoomCanvas: React.FC = () => {
  const {
    roomImageUrl,
    roomDimensions,
    roomAnalysis,
    objects,
    selectedObjectId,
    selectObject,
    updateObject,
    addObject,
    zoom,
    setZoom,
    pan,
    setPan,
    activeTool,
    showSurfaces,
    showDepth,
    showEdges,
    showObjects,
    showLighting,
    showGuides,
    recommendations,
    applyRecommendation,
    setRecommendations,
    setRoomImage,
    setRoomAnalysis,
    setIsAnalyzing,
    selectedCVObjectId,
    selectCVObject,
    hoveredCVObjectId,
    setHoveredCVObject,
    wallConfig,
    isEditingMask,
    editingPolygon,
    activeEditObjectId,
    startEditingMask,
    cancelEditingMask,
    updateEditingPoint,
    addEditingPoint,
    removeEditingPoint,
    moveEditingPolygon,
    commitEditedMask,
    inpaintRemoveObject,
    extractObjectToLayer,
    isRefiningWithSAM,
    samPositivePoints,
    samNegativePoints,
    addSamPoint,
    setIsRefiningWithSAM,
    applySamRefinement,
    clearSamPoints,
  } = useEditorStore();

  const handleLoadDemo = async (demoId: string = 'showcase') => {
    try {
      setIsAnalyzing(true, 'Loading comprehensive test room...', 20);
      const demoRes = await api.loadDemo(demoId);
      setRoomImage(demoRes.imageUrl, demoRes.width, demoRes.height, demoRes.projectId);

      setIsAnalyzing(true, 'Running 2.5D semantic segmentation & depth estimation...', 50);
      const analysis = await api.analyzeRoom(demoRes.projectId);
      setRoomAnalysis(analysis);

      // If loading the showcase suite, populate live starter lighting & furniture
      if (demoId === 'showcase' && objects.length === 0) {
        // Arc Floor Lamp (live light simulation)
        addObject({
          name: 'Arc Floor Lamp',
          category: 'floor_lamp',
          imageUrl: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=300&q=80',
          x: Math.round(demoRes.width * 0.74),
          y: Math.round(demoRes.height * 0.30),
          width: 140,
          height: 270,
          rotation: 0,
          opacity: 1,
          isLocked: false,
          relativeDepth: 0.45,
          lightConfig: {
            enabled: true,
            type: 'floor_lamp',
            temperature: 3000,
            intensity: 85,
            color: '#FFE0A8',
            beamSpread: 140,
            direction: 180,
            attenuation: 1.2,
          },
        });

        // Scandinavian Pendant Chandelier
        addObject({
          name: 'Scandinavian Pendant Chandelier',
          category: 'ceiling_light',
          imageUrl: 'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=300&q=80',
          x: Math.round(demoRes.width * 0.42),
          y: Math.round(demoRes.height * 0.08),
          width: 110,
          height: 140,
          rotation: 0,
          opacity: 1,
          isLocked: false,
          relativeDepth: 0.7,
          lightConfig: {
            enabled: true,
            type: 'ceiling_light',
            temperature: 4000,
            intensity: 90,
            color: '#F4F7FC',
            beamSpread: 180,
            direction: 180,
            attenuation: 1.0,
          },
        });

        // Minimalist Accent Chair
        addObject({
          name: 'Minimalist Accent Chair',
          category: 'furniture',
          imageUrl: 'https://images.unsplash.com/photo-1580481077195-c9927977eb7a?auto=format&fit=crop&w=300&q=80',
          x: Math.round(demoRes.width * 0.12),
          y: Math.round(demoRes.height * 0.55),
          width: 140,
          height: 160,
          rotation: 0,
          opacity: 1,
          isLocked: false,
          relativeDepth: 0.35,
        });
      }

      setIsAnalyzing(false);
    } catch (err: any) {
      console.error(err);
      setIsAnalyzing(false);
      alert('Room analysis error: ' + (err.message || 'Check backend status'));
    }
  };

  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [startPan, setStartPan] = useState({ x: 0, y: 0 });
  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const [draggingPointIdx, setDraggingPointIdx] = useState<number | null>(null);
  const [isDraggingPolygon, setIsDraggingPolygon] = useState(false);
  const lastMousePosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const hoveredDetId = hoveredCVObjectId;
  const setHoveredDetId = setHoveredCVObject;
  const selectedDetId = selectedCVObjectId;
  const setSelectedDetId = selectCVObject;

  // Spacebar hotkey listener for temporary Pan/Hand tool (Figma style)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        !e.repeat &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        setIsSpacePressed(true);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpacePressed(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const getSvgCoordinates = (e: React.MouseEvent | MouseEvent) => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const pt = svgRef.current.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svgRef.current.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const p = pt.matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  };

  const handleVertexMouseDown = (e: React.MouseEvent, idx: number) => {
    e.stopPropagation();
    e.preventDefault();
    setDraggingPointIdx(idx);
  };

  // Robust global window listeners for smooth vertex dragging, polygon dragging, and panning
  useEffect(() => {
    const handleWindowMouseMove = (e: MouseEvent) => {
      if (draggingPointIdx !== null && isEditingMask) {
        const coords = getSvgCoordinates(e);
        updateEditingPoint(draggingPointIdx, coords.x, coords.y);
      } else if (isDraggingPolygon && isEditingMask) {
        const coords = getSvgCoordinates(e);
        const dx = coords.x - lastMousePosRef.current.x;
        const dy = coords.y - lastMousePosRef.current.y;
        lastMousePosRef.current = coords;
        moveEditingPolygon(dx, dy);
      } else if (isPanning) {
        setPan({
          x: e.clientX - startPan.x,
          y: e.clientY - startPan.y,
        });
      }
    };

    const handleWindowMouseUp = () => {
      setDraggingPointIdx(null);
      setIsDraggingPolygon(false);
      setIsPanning(false);
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, [draggingPointIdx, isDraggingPolygon, isPanning, isEditingMask, startPan, pan, updateEditingPoint, moveEditingPolygon, setPan]);

  // Handle Pan and Zoom on container
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;
    setZoom((prev) => Math.max(0.2, Math.min(3, prev * zoomFactor)));
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (activeTool === 'hand' || e.button === 1 || isSpacePressed) {
      setIsPanning(true);
      setStartPan({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  };

  // Surface Snapping Helper: calculates natural placement surface match
  const selectedObj = objects.find((o) => o.id === selectedObjectId);
  let snapSurface: SurfaceType | null = null;
  let isSnapValid = true;

  if (selectedObj && roomAnalysis) {
    const bottomCenterX = selectedObj.x + selectedObj.width / 2;
    const bottomCenterY = selectedObj.y + selectedObj.height;

    // Approximate surface type by Y position relative to horizon
    const horizon = roomAnalysis.horizonY || roomDimensions.height * 0.45;
    if (bottomCenterY > horizon + 50) {
      snapSurface = 'floor';
    } else if (bottomCenterY < horizon - 80) {
      snapSurface = 'ceiling';
    } else {
      snapSurface = 'wall';
    }

    // Validate expected surface
    if (selectedObj.category === 'ceiling_light' && snapSurface !== 'ceiling') {
      isSnapValid = false;
    } else if (
      (selectedObj.category === 'furniture' || selectedObj.category === 'floor_lamp') &&
      snapSurface !== 'floor'
    ) {
      isSnapValid = false;
    }
  }

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      className={`relative flex-1 bg-[#121212] overflow-hidden flex items-center justify-center select-none ${
        activeTool === 'hand' || isPanning || isSpacePressed
          ? 'cursor-grab active:cursor-grabbing'
          : 'cursor-default'
      }`}
    >
      {/* Canvas Viewport Transformer */}
      <div
        className="relative flex-shrink-0 origin-center shadow-2xl"
        style={{
          width: `${roomDimensions.width}px`,
          height: `${roomDimensions.height}px`,
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        }}
      >
        {/* Layer 1: Base Room Photograph */}
        {roomImageUrl ? (
          <img
            src={roomImageUrl}
            alt="Room Photograph"
            className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
            style={{ width: `${roomDimensions.width}px`, height: `${roomDimensions.height}px` }}
          />
        ) : (
          <div className="absolute inset-0 bg-[#181818] border border-dashed border-[#333333] flex flex-col items-center justify-center text-center p-6 text-[#A1A1AA]">
            <Sparkles className="w-12 h-12 text-accent mb-3 animate-pulse" />
            <h3 className="text-base font-semibold text-[#F5F5F5] mb-1">Interactive Interior Design Studio</h3>
            <p className="text-xs max-w-sm leading-relaxed mb-4 text-[#A1A1AA]">
              Upload any room photograph to begin 2.5D spatial analysis, or load our pre-calibrated modern living room with a single click.
            </p>
            <div className="flex items-center gap-3">
              <button
                onClick={() => handleLoadDemo('showcase')}
                className="px-4 py-2 bg-accent hover:bg-accent-hover text-white text-xs font-semibold rounded-md shadow-lg shadow-accent/30 flex items-center gap-2 transition-all hover:scale-105"
              >
                <Sparkles className="w-4 h-4" />
                <span>Load Master Showcase (All Elements)</span>
              </button>
              <button
                onClick={() => handleLoadDemo('living')}
                className="px-3 py-2 bg-[#252525] hover:bg-[#303030] text-[#D4D4D8] text-xs font-medium rounded-md border border-[#444444] transition-all"
              >
                <span>Demo Living Room</span>
              </button>
            </div>
          </div>
        )}

        {/* Layer 1b: Real-Time Interactive Wall Paint & Wallpaper Overlay */}
        {wallConfig.type !== 'none' && roomAnalysis?.wallMaskUrl && (
          <div
            className="absolute inset-0 pointer-events-none z-[8] transition-opacity duration-200"
            style={{
              width: `${roomDimensions.width}px`,
              height: `${roomDimensions.height}px`,
              WebkitMaskImage: `url(${roomAnalysis.wallMaskUrl})`,
              maskImage: `url(${roomAnalysis.wallMaskUrl})`,
              WebkitMaskSize: '100% 100%',
              maskSize: '100% 100%',
              WebkitMaskRepeat: 'no-repeat',
              maskRepeat: 'no-repeat',
              mixBlendMode: wallConfig.blendMode || 'multiply',
              opacity: wallConfig.opacity,
            }}
          >
            {wallConfig.type === 'color' && (
              <div
                className="w-full h-full"
                style={{
                  backgroundColor: wallConfig.color,
                }}
              />
            )}

            {wallConfig.type === 'wallpaper' && wallConfig.wallpaperUrl && (
              <div
                className="w-full h-full"
                style={{
                  backgroundImage: `url(${wallConfig.wallpaperUrl})`,
                  backgroundRepeat: 'repeat',
                  backgroundSize: `${wallConfig.patternScale || 180}px`,
                }}
              />
            )}
          </div>
        )}

        {/* Layer 2: Computer Vision Surfaces Overlay */}
        {showSurfaces && roomAnalysis?.surfaceMaskCompositeUrl && (
          <img
            src={roomAnalysis.surfaceMaskCompositeUrl}
            alt="Surface Segmentation"
            className="absolute inset-0 w-full h-full object-contain pointer-events-none opacity-60 z-10"
            style={{ width: `${roomDimensions.width}px`, height: `${roomDimensions.height}px` }}
          />
        )}

        {showDepth && roomAnalysis?.depthMapUrl && (
          <img
            src={roomAnalysis.depthMapUrl}
            alt="Relative Depth Map"
            className="absolute inset-0 w-full h-full object-contain pointer-events-none opacity-70 mix-blend-luminosity z-10"
            style={{ width: `${roomDimensions.width}px`, height: `${roomDimensions.height}px` }}
          />
        )}

        {showEdges && roomAnalysis?.edgeMapUrl && (
          <img
            src={roomAnalysis.edgeMapUrl}
            alt="Edges & Contours"
            className="absolute inset-0 w-full h-full object-contain pointer-events-none opacity-80 mix-blend-screen z-10"
            style={{ width: `${roomDimensions.width}px`, height: `${roomDimensions.height}px` }}
          />
        )}

        {/* Layer 2b: Photoshop-Style Exact Object Silhouette Masks & Outlines */}
        {(showObjects || isEditingMask || isRefiningWithSAM) && roomAnalysis?.objects && roomAnalysis.objects.length > 0 && (
          <div className={`absolute inset-0 ${isEditingMask || isRefiningWithSAM ? 'pointer-events-auto z-30' : 'pointer-events-none z-[25]'}`}>
            <svg
              ref={svgRef}
              className={`absolute inset-0 w-full h-full ${
                isRefiningWithSAM
                  ? 'pointer-events-auto cursor-crosshair'
                  : isEditingMask
                  ? 'pointer-events-auto'
                  : 'pointer-events-none'
              }`}
              onClick={(e) => {
                if (isRefiningWithSAM) {
                  const { x, y } = getSvgCoordinates(e);
                  const isPositive = !e.shiftKey && !e.altKey;
                  addSamPoint([Math.round(x), Math.round(y)], isPositive);
                }
              }}
              viewBox={`0 0 ${roomDimensions.width} ${roomDimensions.height}`}
              style={{ width: `${roomDimensions.width}px`, height: `${roomDimensions.height}px` }}
            >
              <defs>
                {roomAnalysis.objects.map((det) => {
                  const col = det.color || '#8B5CF6';
                  return (
                    <filter key={`glow-${det.id}`} id={`glow-${det.id}`} x="-20%" y="-20%" width="140%" height="140%">
                      <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor={col} floodOpacity="0.8" />
                    </filter>
                  );
                })}
              </defs>

              {roomAnalysis.objects.map((det) => {
                const col = det.color || '#8B5CF6';
                const isHovered = hoveredDetId === det.id;
                const isSelected = selectedDetId === det.id;
                const isEditingThis = isEditingMask && activeEditObjectId === det.id;
                const currentPolygon = isEditingThis && editingPolygon ? editingPolygon : det.polygon;

                if (currentPolygon && currentPolygon.length > 2) {
                  const pointsStr = currentPolygon.map((p) => `${p[0]},${p[1]}`).join(' ');
                  return (
                    <g key={det.id}>
                      <polygon
                        points={pointsStr}
                        fill={col}
                        fillOpacity={isSelected ? 0.38 : isHovered ? 0.28 : 0.16}
                        stroke={col}
                        strokeWidth={isSelected ? 3 : isHovered ? 2.5 : 1.8}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        filter={isHovered || isSelected ? `url(#glow-${det.id})` : undefined}
                        className={`pointer-events-auto transition-all duration-150 ${
                          isEditingThis ? 'cursor-move' : 'cursor-pointer'
                        }`}
                        onMouseEnter={() => setHoveredDetId(det.id)}
                        onMouseLeave={() => setHoveredDetId(null)}
                        onMouseDown={(e) => {
                          if (isEditingThis) {
                            e.stopPropagation();
                            e.preventDefault();
                            setIsDraggingPolygon(true);
                            lastMousePosRef.current = getSvgCoordinates(e);
                          }
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isEditingThis) {
                            setSelectedDetId(selectedDetId === det.id ? null : det.id);
                          }
                        }}
                      />
                      {isSelected && (
                        <polygon
                          points={pointsStr}
                          fill="none"
                          stroke="#FFFFFF"
                          strokeWidth={1.6}
                          strokeLinejoin="round"
                          strokeLinecap="round"
                          className="marching-ants pointer-events-none"
                        />
                      )}

                      {/* Interactive Vertex Handles in Manual Edit Mode */}
                      {isEditingThis &&
                        currentPolygon.map((pt, pIdx) => {
                          const nextPt = currentPolygon[(pIdx + 1) % currentPolygon.length];
                          const midX = (pt[0] + nextPt[0]) / 2;
                          const midY = (pt[1] + nextPt[1]) / 2;
                          return (
                            <g key={`handle-group-${det.id}-${pIdx}`}>
                              {/* Midpoint Clickable Handle to Insert Anchor */}
                              <circle
                                cx={midX}
                                cy={midY}
                                r={5}
                                fill={col}
                                stroke="#FFFFFF"
                                strokeWidth={2}
                                className="cursor-pointer pointer-events-auto transition-transform hover:scale-150 shadow-md"
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  addEditingPoint(pIdx, midX, midY);
                                }}
                              >
                                <title>Click to add anchor point</title>
                              </circle>

                              {/* Draggable Vertex Handle */}
                              <circle
                                cx={pt[0]}
                                cy={pt[1]}
                                r={7.5}
                                fill="#FFFFFF"
                                stroke={col}
                                strokeWidth={2.5}
                                className="cursor-move pointer-events-auto shadow-2xl transition-transform hover:scale-125"
                                onMouseDown={(e) => handleVertexMouseDown(e, pIdx)}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  removeEditingPoint(pIdx);
                                }}
                              >
                                <title>Drag to adjust contour • Double-click to remove point</title>
                              </circle>
                              <text
                                x={pt[0]}
                                y={pt[1] - 10}
                                textAnchor="middle"
                                fill="#FFFFFF"
                                className="text-[10px] font-mono font-bold pointer-events-none select-none drop-shadow"
                              >
                                {pIdx + 1}
                              </text>
                            </g>
                          );
                        })}
                    </g>
                  );
                }

                // Fallback to bounding box rect if polygon not present
                const [bx, by, bw, bh] = det.bbox;
                return (
                  <g key={det.id}>
                    <rect
                      x={bx}
                      y={by}
                      width={bw}
                      height={bh}
                      rx={6}
                      fill={col}
                      fillOpacity={isSelected ? 0.38 : isHovered ? 0.28 : 0.16}
                      stroke={col}
                      strokeWidth={isSelected ? 3 : 2}
                      className="pointer-events-auto cursor-pointer transition-all duration-150"
                      onMouseEnter={() => setHoveredDetId(det.id)}
                      onMouseLeave={() => setHoveredDetId(null)}
                      onClick={() => setSelectedDetId(selectedDetId === det.id ? null : det.id)}
                    />
                    {isSelected && (
                      <rect
                        x={bx}
                        y={by}
                        width={bw}
                        height={bh}
                        rx={6}
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth={1.6}
                        className="marching-ants pointer-events-none"
                      />
                    )}
                  </g>
                );
              })}

              {/* SAM 2.1 Neural Point Prompts Overlay */}
              {isRefiningWithSAM && (
                <g className="sam-points pointer-events-none">
                  {samPositivePoints.map((pt, i) => (
                    <g key={`sam-pos-${i}`}>
                      <circle cx={pt[0]} cy={pt[1]} r={8} fill="#10B981" stroke="#FFFFFF" strokeWidth={2.5} />
                      <text x={pt[0]} y={pt[1] + 3.5} textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="bold">+</text>
                    </g>
                  ))}
                  {samNegativePoints.map((pt, i) => (
                    <g key={`sam-neg-${i}`}>
                      <circle cx={pt[0]} cy={pt[1]} r={8} fill="#EF4444" stroke="#FFFFFF" strokeWidth={2.5} />
                      <text x={pt[0]} y={pt[1] + 3.5} textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="bold">-</text>
                    </g>
                  ))}
                </g>
              )}
            </svg>

            {/* Floating Object Label & Inpainting / Mask Toolbar */}
            {roomAnalysis.objects.map((det) => {
              const col = det.color || '#8B5CF6';
              const isHovered = hoveredDetId === det.id;
              const isSelected = selectedDetId === det.id;
              const isEditingThis = isEditingMask && activeEditObjectId === det.id;
              const pillX = det.center ? det.center[0] : det.bbox[0] + det.bbox[2] / 2;
              const pillY = Math.max(34, det.bbox[1] - 14);

              return (
                <div key={`badge-container-${det.id}`}>
                  {/* Floating Action Toolbar on Selected Object */}
                  {isSelected && (
                    <div
                      className="absolute pointer-events-auto flex items-center gap-1.5 p-1 bg-[#181818]/95 border border-accent/60 rounded-full shadow-2xl backdrop-blur -translate-x-1/2 -translate-y-full z-25"
                      style={{
                        left: `${pillX}px`,
                        top: `${Math.max(28, pillY - 14)}px`,
                      }}
                    >
                      {isEditingThis ? (
                        <>
                          <button
                            onClick={() => commitEditedMask(det.id)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full text-[10px] font-semibold flex items-center gap-1 shadow-md transition-all hover:scale-105"
                          >
                            <Check className="w-3 h-3" />
                            <span>Save Mask</span>
                          </button>
                          <button
                            onClick={cancelEditingMask}
                            className="px-2 py-1 bg-[#252525] hover:bg-[#333333] text-[#A1A1AA] hover:text-white rounded-full text-[10px] flex items-center gap-1 transition-all"
                          >
                            <X className="w-3 h-3" />
                            <span>Cancel</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => startEditingMask(det.id)}
                            className="px-2.5 py-1 bg-accent/20 hover:bg-accent/40 text-accent border border-accent/50 rounded-full text-[10px] font-medium flex items-center gap-1 transition-all hover:scale-105"
                            title="Drag vertices to reshape object mask"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit Mask</span>
                          </button>
                          <button
                            onClick={() => inpaintRemoveObject(det.id)}
                            className="px-2.5 py-1 bg-red-500/20 hover:bg-red-500/40 text-red-300 border border-red-500/50 rounded-full text-[10px] font-medium flex items-center gap-1 transition-all hover:scale-105"
                            title="Erase object from photo and reconstruct floor/walls"
                          >
                            <Eraser className="w-3 h-3 text-red-400" />
                            <span>Erase / Inpaint</span>
                          </button>
                          <button
                            onClick={() => extractObjectToLayer(det.id)}
                            className="px-2.5 py-1 bg-blue-500/20 hover:bg-blue-500/40 text-blue-300 border border-blue-500/50 rounded-full text-[10px] font-medium flex items-center gap-1 transition-all hover:scale-105"
                            title="Cut out object into a transparent draggable canvas layer"
                          >
                            <Scissors className="w-3 h-3 text-blue-400" />
                            <span>Extract Layer</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {/* Primary Object Identifier Pill */}
                  <div
                    className={`absolute pointer-events-auto cursor-pointer -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded-full text-xs font-semibold text-white flex items-center gap-1.5 shadow-xl transition-all duration-150 select-none ${
                      isHovered || isSelected ? 'scale-110 ring-2 ring-white ring-offset-1 ring-offset-[#181818]' : 'opacity-90'
                    }`}
                    style={{
                      left: `${pillX}px`,
                      top: `${pillY}px`,
                      backgroundColor: col,
                      boxShadow: `0 4px 14px ${col}66`,
                    }}
                    onMouseEnter={() => setHoveredDetId(det.id)}
                    onMouseLeave={() => setHoveredDetId(null)}
                    onClick={() => setSelectedDetId(selectedDetId === det.id ? null : det.id)}
                  >
                    <Sparkles className="w-3 h-3 text-white" />
                    <span>{det.label}</span>
                    <span className="text-[10px] bg-black/40 px-1.5 py-0.2 rounded-full font-mono">
                      {Math.round(det.confidence * 100)}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Layer 3: Real-Time Lighting Simulation Overlay */}
        <LightingCanvasOverlay
          width={roomDimensions.width}
          height={roomDimensions.height}
          objects={objects}
          showLighting={showLighting}
        />

        {/* Layer 4: Interactive Konva Stage for Objects */}
        <div className={`absolute inset-0 ${isEditingMask || isRefiningWithSAM ? 'pointer-events-none z-10' : 'pointer-events-auto z-20'}`}>
          <Stage
            width={roomDimensions.width}
            height={roomDimensions.height}
            onClick={(e) => {
              if (e.target === e.target.getStage()) {
                selectObject(null);
                setSelectedDetId(null);
              }
            }}
            onMouseDown={(e) => {
              if (
                e.target === e.target.getStage() &&
                (activeTool === 'hand' || isSpacePressed || e.evt.button === 1)
              ) {
                setIsPanning(true);
                setStartPan({ x: e.evt.clientX - pan.x, y: e.evt.clientY - pan.y });
              }
            }}
          >
            <Layer>
              {objects.map((obj) => (
                <KonvaObjectItem
                  key={obj.id}
                  obj={obj}
                  isSelected={selectedObjectId === obj.id}
                  onSelect={() => selectObject(obj.id)}
                  onChange={(updates) => updateObject(obj.id, updates)}
                />
              ))}
            </Layer>
          </Stage>
        </div>

        {/* Layer 5: Surface Snapping & Guides Indicator */}
        {showGuides && selectedObj && snapSurface && (
          <div
            className={`absolute pointer-events-none z-30 px-2 py-0.5 rounded text-[10px] font-medium flex items-center gap-1 shadow-md transition-all ${isSnapValid
              ? 'bg-emerald-500/90 text-white'
              : 'bg-amber-500/90 text-white'
              }`}
            style={{
              left: `${selectedObj.x + selectedObj.width / 2}px`,
              top: `${selectedObj.y + selectedObj.height + 8}px`,
              transform: 'translateX(-50%)',
            }}
          >
            {isSnapValid ? (
              <>
                <CheckCircle2 className="w-3 h-3" />
                <span>Snapped to {snapSurface}</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-3 h-3" />
                <span>Prefer {selectedObj.category.includes('light') ? 'ceiling' : 'floor'}</span>
              </>
            )}
          </div>
        )}

        {/* Layer 6: Heuristic Placement Recommendations Markers */}
        {recommendations.length > 0 && (
          <div className="absolute inset-0 pointer-events-none z-30">
            {recommendations.map((rec, index) => (
              <div
                key={rec.id}
                onClick={() => applyRecommendation(rec)}
                className="absolute pointer-events-auto transform -translate-x-1/2 -translate-y-1/2 group cursor-pointer"
                style={{ left: `${rec.x}px`, top: `${rec.y}px` }}
              >
                <div className="w-7 h-7 rounded-full bg-accent text-white flex items-center justify-center font-bold text-xs shadow-lg shadow-accent/50 group-hover:scale-125 transition-transform border-2 border-white">
                  {index + 1}
                </div>
                <div className="absolute left-1/2 -translate-x-1/2 -top-7 hidden group-hover:flex bg-[#181818] border border-accent text-[10px] text-white px-2 py-0.5 rounded shadow-lg whitespace-nowrap items-center gap-1">
                  <span>Score: {Math.round(rec.score * 100)}%</span>
                  <span className="text-[#A1A1AA]">• Click to Apply</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SAM 2.1 Neural Refinement Floating Notification Banner */}
      {isRefiningWithSAM && (
        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 z-40 bg-[#1C1C1E]/95 backdrop-blur-md border border-emerald-500/60 rounded-xl px-4 py-2 shadow-2xl flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 text-emerald-400 font-medium">
            <Wand2 className="w-4 h-4" />
            <span>SAM 2.1 Neural Refinement Active</span>
          </div>
          <div className="text-[#A1A1AA] text-[11px] border-l border-[#333333] pl-3">
            Click inside object to <strong className="text-emerald-400">Include (+)</strong> • Shift-Click to <strong className="text-red-400">Exclude (-)</strong>
          </div>
          <button
            onClick={() => setIsRefiningWithSAM(false)}
            className="ml-2 text-xs text-[#A1A1AA] hover:text-white px-2 py-0.5 rounded bg-[#2A2A2E] hover:bg-[#38383E]"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Floating Canvas Quick Status Bar */}
      <div className="absolute bottom-3 left-4 bg-[#181818]/90 backdrop-blur border border-[#333333] rounded px-2.5 py-1 text-[11px] text-[#A1A1AA] flex items-center gap-3 z-30 select-none">
        <span>Space: {roomDimensions.width} × {roomDimensions.height}</span>
        <span>•</span>
        <span>Objects: {objects.length}</span>
        <span>•</span>
        <span>Zoom: {Math.round(zoom * 100)}%</span>
        {recommendations.length > 0 && (
          <>
            <span>•</span>
            <button
              onClick={() => setRecommendations([])}
              className="text-accent hover:underline flex items-center gap-1"
            >
              Clear {recommendations.length} Recommendations
            </button>
          </>
        )}
      </div>
    </div>
  );
};
