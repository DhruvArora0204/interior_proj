import React, { useRef, useState } from 'react';
import {
  MousePointer,
  Hand,
  Scan,
  Lightbulb,
  Upload,
  Plus,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Trash2,
  ChevronDown,
  ChevronRight,
  Layers as LayersIcon,
  Sparkles,
  Sun,
  Grid,
  Layers,
  FileImage,
  Paintbrush,
} from 'lucide-react';
import { useEditorStore } from '../../stores/useEditorStore';
import { api } from '../../services/api';
import { CanvasObject, ObjectCategory } from '../../types';
import { WallCustomizerPanel } from '../properties/WallCustomizerPanel';

// Built-in starter assets for instant testing and decoration
const SAMPLE_ASSETS: {
  name: string;
  category: ObjectCategory;
  url: string;
  width: number;
  height: number;
}[] = [
  {
    name: 'Modern Charcoal Sofa',
    category: 'furniture',
    url: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=400&q=80',
    width: 240,
    height: 140,
  },
  {
    name: 'Minimalist Accent Chair',
    category: 'furniture',
    url: 'https://images.unsplash.com/photo-1580481077195-c9927977eb7a?auto=format&fit=crop&w=300&q=80',
    width: 140,
    height: 160,
  },
  {
    name: 'Arc Floor Lamp',
    category: 'floor_lamp',
    url: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=300&q=80',
    width: 110,
    height: 220,
  },
  {
    name: 'Scandinavian Pendant Light',
    category: 'ceiling_light',
    url: 'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=300&q=80',
    width: 120,
    height: 130,
  },
  {
    name: 'Potted Monstera Plant',
    category: 'decorative',
    url: 'https://images.unsplash.com/photo-1614594975525-e45190c55d0b?auto=format&fit=crop&w=300&q=80',
    width: 110,
    height: 170,
  },
  {
    name: 'Solid Oak Coffee Table',
    category: 'furniture',
    url: 'https://images.unsplash.com/photo-1533090481720-856c6e3c1fdc?auto=format&fit=crop&w=300&q=80',
    width: 170,
    height: 100,
  },
];

export const LeftSidebar: React.FC = () => {
  const {
    activeTool,
    setActiveTool,
    setRoomImage,
    setRoomAnalysis,
    setIsAnalyzing,
    isAnalyzing,
    analysisStep,
    analysisProgress,
    roomImageUrl,
    roomAnalysis,
    objects,
    selectedObjectId,
    selectObject,
    updateObject,
    removeObject,
    addObject,
    showSurfaces,
    showDepth,
    showEdges,
    showObjects,
    showLighting,
    showGuides,
    setToggle,
    selectedCVObjectId,
    selectCVObject,
    hoveredCVObjectId,
    setHoveredCVObject,
  } = useEditorStore();

  const [activeTab, setActiveTab] = useState<'add' | 'layers' | 'walls' | 'cv'>('add');
  const roomFileInputRef = useRef<HTMLInputElement>(null);
  const objectFileInputRef = useRef<HTMLInputElement>(null);

  // Handle Room Photo Upload
  const handleRoomUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsAnalyzing(true, 'Uploading room photo...', 15);
      const uploadRes = await api.uploadRoom(file);
      setRoomImage(uploadRes.imageUrl, uploadRes.width, uploadRes.height, uploadRes.projectId);

      setIsAnalyzing(true, 'Running semantic segmentation & depth estimation...', 45);
      const analysis = await api.analyzeRoom(uploadRes.projectId);
      setRoomAnalysis(analysis);
      setIsAnalyzing(false);
    } catch (err: any) {
      console.error(err);
      setIsAnalyzing(false);
      alert('Room analysis error: ' + (err.message || 'Check backend status'));
    }
  };

  // Handle Preset Demo Room Load
  const handleLoadDemo = async (demoId: string = 'showcase') => {
    try {
      setIsAnalyzing(true, 'Loading comprehensive test room...', 20);
      const demoRes = await api.loadDemo(demoId);
      setRoomImage(demoRes.imageUrl, demoRes.width, demoRes.height, demoRes.projectId);

      setIsAnalyzing(true, 'Running 2.5D semantic segmentation & depth estimation...', 50);
      const analysis = await api.analyzeRoom(demoRes.projectId);
      setRoomAnalysis(analysis);

      // Pre-populate showcase test objects if loading showcase suite
      if (demoId === 'showcase' && objects.length === 0) {
        // Arc Floor Lamp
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

  // Handle Transparent PNG Object Upload
  const handleObjectUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const classified = await api.classifyObject(file);
      addObject({
        name: classified.name,
        category: classified.category,
        imageUrl: classified.imageUrl,
        x: 400,
        y: 350,
        width: 160,
        height: 160,
        rotation: 0,
        opacity: 1,
        relativeDepth: 0.5,
      });
    } catch (err: any) {
      console.error(err);
      // Fallback local file URL
      const objectUrl = URL.createObjectURL(file);
      addObject({
        name: file.name.replace(/\.[^/.]+$/, ''),
        category: 'furniture',
        imageUrl: objectUrl,
        x: 400,
        y: 350,
        width: 160,
        height: 160,
        rotation: 0,
        opacity: 1,
        relativeDepth: 0.5,
      });
    }
  };

  const handleAddSampleAsset = (asset: typeof SAMPLE_ASSETS[0]) => {
    addObject({
      name: asset.name,
      category: asset.category,
      imageUrl: asset.url,
      x: 350 + Math.random() * 80,
      y: 280 + Math.random() * 80,
      width: asset.width,
      height: asset.height,
      rotation: 0,
      opacity: 1,
      relativeDepth: 0.5,
    });
  };

  return (
    <aside className="w-72 bg-[#202020] border-r border-[#333333] flex flex-col h-full z-20 select-none">
      {/* Primary Tool Switcher */}
      <div className="h-11 border-b border-[#333333] px-2 flex items-center justify-around bg-[#181818]/60">
        <button
          onClick={() => setActiveTool('select')}
          className={`p-1.5 rounded transition-colors ${
            activeTool === 'select' ? 'bg-accent/20 text-accent' : 'text-[#A1A1AA] hover:text-[#F5F5F5]'
          }`}
          title="Select & Transform (V)"
        >
          <MousePointer className="w-4 h-4" />
        </button>
        <button
          onClick={() => setActiveTool('hand')}
          className={`p-1.5 rounded transition-colors ${
            activeTool === 'hand' ? 'bg-accent/20 text-accent' : 'text-[#A1A1AA] hover:text-[#F5F5F5]'
          }`}
          title="Pan Canvas (H)"
        >
          <Hand className="w-4 h-4" />
        </button>
        <button
          onClick={() => setActiveTool('surface')}
          className={`p-1.5 rounded transition-colors ${
            activeTool === 'surface' ? 'bg-accent/20 text-accent' : 'text-[#A1A1AA] hover:text-[#F5F5F5]'
          }`}
          title="Inspect Surfaces (S)"
        >
          <Scan className="w-4 h-4" />
        </button>
        <button
          onClick={() => setActiveTool('lighting')}
          className={`p-1.5 rounded transition-colors ${
            activeTool === 'lighting' ? 'bg-accent/20 text-accent' : 'text-[#A1A1AA] hover:text-[#F5F5F5]'
          }`}
          title="Lighting Simulation (L)"
        >
          <Lightbulb className="w-4 h-4" />
        </button>
      </div>

      {/* Sidebar Tabs */}
      <div className="flex border-b border-[#333333] bg-[#181818]/40">
        <button
          onClick={() => setActiveTab('add')}
          className={`flex-1 py-2 text-[11px] font-medium text-center border-b-2 transition-colors ${
            activeTab === 'add' ? 'border-accent text-[#F5F5F5]' : 'border-transparent text-[#A1A1AA] hover:text-[#F5F5F5]'
          }`}
        >
          Assets
        </button>
        <button
          onClick={() => setActiveTab('layers')}
          className={`flex-1 py-2 text-[11px] font-medium text-center border-b-2 transition-colors ${
            activeTab === 'layers' ? 'border-accent text-[#F5F5F5]' : 'border-transparent text-[#A1A1AA] hover:text-[#F5F5F5]'
          }`}
        >
          Layers ({objects.length + (roomImageUrl ? 1 : 0)})
        </button>
        <button
          onClick={() => setActiveTab('walls')}
          className={`flex-1 py-2 text-[11px] font-medium text-center border-b-2 transition-colors flex items-center justify-center gap-1 ${
            activeTab === 'walls' ? 'border-accent text-[#F5F5F5]' : 'border-transparent text-[#A1A1AA] hover:text-[#F5F5F5]'
          }`}
        >
          <Paintbrush className="w-3 h-3 text-accent" />
          <span>Walls</span>
        </button>
        <button
          onClick={() => setActiveTab('cv')}
          className={`flex-1 py-2 text-[11px] font-medium text-center border-b-2 transition-colors ${
            activeTab === 'cv' ? 'border-accent text-[#F5F5F5]' : 'border-transparent text-[#A1A1AA] hover:text-[#F5F5F5]'
          }`}
        >
          Analysis
        </button>
      </div>

      {/* Tab Contents */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* TAB 1: ASSETS & UPLOAD */}
        {activeTab === 'add' && (
          <div className="space-y-4">
            {/* Room Image Upload Button */}
            <div>
              <input
                ref={roomFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg"
                className="hidden"
                onChange={handleRoomUpload}
              />
              <button
                onClick={() => roomFileInputRef.current?.click()}
                disabled={isAnalyzing}
                className="w-full py-2 px-3 border border-dashed border-[#444444] hover:border-accent bg-[#292929]/50 hover:bg-[#292929] rounded-md flex items-center justify-center gap-2 text-xs font-medium text-[#F5F5F5] transition-all group"
              >
                <FileImage className="w-4 h-4 text-accent group-hover:scale-110 transition-transform" />
                <span>{roomImageUrl ? 'Replace Room Photo' : 'Upload Room Photo'}</span>
              </button>
              {isAnalyzing && (
                <div className="mt-2 p-2 bg-[#292929] rounded text-[11px] text-[#A1A1AA]">
                  <div className="flex justify-between mb-1">
                    <span>{analysisStep}</span>
                    <span>{analysisProgress}%</span>
                  </div>
                  <div className="w-full bg-[#181818] h-1.5 rounded-full overflow-hidden">
                    <div
                      className="bg-accent h-full transition-all duration-300"
                      style={{ width: `${analysisProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Preset Demo Rooms for Instant Testing */}
            <div className="p-2.5 bg-[#292929]/50 border border-[#333333] rounded-md space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#F5F5F5] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-accent" />
                  Preset Test Rooms
                </span>
                <span className="text-[10px] text-accent font-medium">1-Click Test</span>
              </div>
              <div className="space-y-1.5">
                {[
                  {
                    id: 'showcase',
                    name: 'Master Showcase (All Elements)',
                    desc: 'Walls, Floor, Ceiling, Lamps, Chandelier & Furniture',
                    badge: 'Everything',
                  },
                  { id: 'living', name: 'Modern Living Room', desc: 'Hardwood floor & wide window', badge: 'Recommended' },
                  { id: 'bedroom', name: 'Scandinavian Bedroom', desc: 'Minimalist wood & soft lighting', badge: null },
                  { id: 'dining', name: 'Contemporary Dining', desc: 'Open architectural space', badge: null },
                ].map((demo) => (
                  <button
                    key={demo.id}
                    onClick={() => handleLoadDemo(demo.id)}
                    disabled={isAnalyzing}
                    className="w-full text-left p-2 rounded bg-[#181818] hover:bg-[#252525] border border-[#333333] hover:border-accent/60 transition-all flex items-center justify-between group disabled:opacity-50"
                  >
                    <div>
                      <div className="text-[11px] font-medium text-[#F5F5F5] group-hover:text-accent transition-colors flex items-center gap-1.5">
                        <span>{demo.name}</span>
                        {demo.badge && (
                          <span className="text-[9px] bg-accent/20 text-accent border border-accent/40 px-1 rounded font-mono">
                            {demo.badge}
                          </span>
                        )}
                      </div>
                      <div className="text-[9px] text-[#A1A1AA]">{demo.desc}</div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-[#A1A1AA] group-hover:text-accent group-hover:translate-x-0.5 transition-all" />
                  </button>
                ))}
              </div>
            </div>

            {/* Furniture / Light PNG Upload */}
            <div>
              <input
                ref={objectFileInputRef}
                type="file"
                accept="image/png"
                className="hidden"
                onChange={handleObjectUpload}
              />
              <button
                onClick={() => objectFileInputRef.current?.click()}
                className="w-full py-2 px-3 bg-[#292929] hover:bg-[#333333] border border-[#333333] rounded-md flex items-center justify-center gap-2 text-xs font-medium text-[#F5F5F5] transition-colors"
              >
                <Upload className="w-4 h-4 text-accent" />
                <span>Upload Custom PNG</span>
              </button>
            </div>

            {/* Starter Asset Catalog */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] uppercase tracking-wider text-[#A1A1AA] font-semibold">
                  Starter Studio Catalog
                </span>
                <span className="text-[10px] text-accent font-medium">Click to Add</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {SAMPLE_ASSETS.map((asset) => (
                  <button
                    key={asset.name}
                    onClick={() => handleAddSampleAsset(asset)}
                    className="p-1.5 bg-[#292929] hover:bg-[#333333] border border-[#333333] rounded-md text-left transition-all hover:border-accent/50 flex flex-col group"
                  >
                    <div className="w-full h-20 rounded bg-[#181818] overflow-hidden mb-1.5 flex items-center justify-center">
                      <img
                        src={asset.url}
                        alt={asset.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    </div>
                    <span className="text-[11px] text-[#F5F5F5] font-medium truncate w-full">
                      {asset.name}
                    </span>
                    <span className="text-[9px] text-[#A1A1AA] capitalize">
                      {asset.category.replace('_', ' ')}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: LAYERS PANEL */}
        {activeTab === 'layers' && (
          <div className="space-y-1">
            {/* Added objects reversed so top layer is first */}
            {[...objects].reverse().map((obj) => (
              <div
                key={obj.id}
                onClick={() => selectObject(obj.id)}
                className={`flex items-center justify-between p-2 rounded text-xs cursor-pointer transition-colors ${
                  selectedObjectId === obj.id
                    ? 'bg-accent/20 border border-accent/60 text-[#F5F5F5]'
                    : 'bg-[#292929]/70 hover:bg-[#292929] text-[#A1A1AA] hover:text-[#F5F5F5]'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <div className="w-5 h-5 rounded bg-[#181818] overflow-hidden flex-shrink-0">
                    <img src={obj.imageUrl} alt="" className="w-full h-full object-cover" />
                  </div>
                  <span className="truncate font-medium">{obj.name}</span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      updateObject(obj.id, { isLocked: !obj.isLocked });
                    }}
                    className="p-1 text-[#A1A1AA] hover:text-[#F5F5F5]"
                  >
                    {obj.isLocked ? <Lock className="w-3 h-3 text-accent" /> : <Unlock className="w-3 h-3" />}
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeObject(obj.id);
                    }}
                    className="p-1 text-[#A1A1AA] hover:text-red-400"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}

            {/* Base room photograph layer */}
            {roomImageUrl && (
              <div className="flex items-center justify-between p-2 rounded text-xs bg-[#181818] border border-[#333333] text-[#A1A1AA]">
                <div className="flex items-center gap-2 truncate">
                  <FileImage className="w-4 h-4 text-accent" />
                  <span className="truncate font-medium">Base Room Photograph</span>
                </div>
                <span className="text-[10px] bg-[#292929] px-1.5 py-0.5 rounded text-[#A1A1AA]">Locked</span>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: WALL FINISHES & WALLPAPER */}
        {activeTab === 'walls' && (
          <WallCustomizerPanel />
        )}

        {/* TAB 4: ANALYSIS & OVERLAYS */}
        {activeTab === 'cv' && (
          <div className="space-y-4">
            {/* Quick Link to Wall Customizer */}
            {roomAnalysis?.wallMaskUrl && (
              <button
                onClick={() => setActiveTab('walls')}
                className="w-full p-2.5 bg-gradient-to-r from-accent/20 to-purple-600/10 hover:from-accent/30 hover:to-purple-600/20 border border-accent/40 rounded-md flex items-center justify-between text-left transition-all group"
              >
                <div className="flex items-center gap-2">
                  <Paintbrush className="w-4 h-4 text-accent group-hover:scale-110 transition-transform" />
                  <div>
                    <span className="text-xs font-semibold text-[#F5F5F5] block">
                      Customize Wall Paint & Wallpaper
                    </span>
                    <span className="text-[10px] text-[#A1A1AA]">
                      Change wall color or apply designer textures
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-accent group-hover:translate-x-0.5 transition-transform" />
              </button>
            )}

            <span className="text-[11px] uppercase tracking-wider text-[#A1A1AA] font-semibold block">
              Computer Vision Overlays
            </span>

            <div className="space-y-2">
              <label className="flex items-center justify-between p-2 bg-[#292929] rounded cursor-pointer hover:bg-[#333333] transition-colors border-l-2 border-accent">
                <div>
                  <span className="text-xs text-[#F5F5F5] font-medium block">Detected Objects & Boundaries</span>
                  <span className="text-[10px] text-[#A1A1AA]">Highlight furniture, doors, windows & decor</span>
                </div>
                <input
                  type="checkbox"
                  checked={showObjects}
                  onChange={() => setToggle('showObjects')}
                  className="accent-accent"
                />
              </label>

              <label className="flex items-center justify-between p-2 bg-[#292929] rounded cursor-pointer hover:bg-[#333333] transition-colors">
                <span className="text-xs text-[#F5F5F5]">Surface Segmentation</span>
                <input
                  type="checkbox"
                  checked={showSurfaces}
                  onChange={() => setToggle('showSurfaces')}
                  className="accent-accent"
                />
              </label>

              <label className="flex items-center justify-between p-2 bg-[#292929] rounded cursor-pointer hover:bg-[#333333] transition-colors">
                <span className="text-xs text-[#F5F5F5]">Monocular Relative Depth</span>
                <input
                  type="checkbox"
                  checked={showDepth}
                  onChange={() => setToggle('showDepth')}
                  className="accent-accent"
                />
              </label>

              <label className="flex items-center justify-between p-2 bg-[#292929] rounded cursor-pointer hover:bg-[#333333] transition-colors">
                <span className="text-xs text-[#F5F5F5]">Edges & Contours</span>
                <input
                  type="checkbox"
                  checked={showEdges}
                  onChange={() => setToggle('showEdges')}
                  className="accent-accent"
                />
              </label>

              <label className="flex items-center justify-between p-2 bg-[#292929] rounded cursor-pointer hover:bg-[#333333] transition-colors">
                <span className="text-xs text-[#F5F5F5]">Real-Time Lighting Simulation</span>
                <input
                  type="checkbox"
                  checked={showLighting}
                  onChange={() => setToggle('showLighting')}
                  className="accent-accent"
                />
              </label>

              <label className="flex items-center justify-between p-2 bg-[#292929] rounded cursor-pointer hover:bg-[#333333] transition-colors">
                <span className="text-xs text-[#F5F5F5]">Surface Snapping Guides</span>
                <input
                  type="checkbox"
                  checked={showGuides}
                  onChange={() => setToggle('showGuides')}
                  className="accent-accent"
                />
              </label>
            </div>

            {roomAnalysis && (
              <div className="space-y-3">
                {/* Detected Objects List */}
                {roomAnalysis.objects && roomAnalysis.objects.length > 0 && (
                  <div className="p-3 bg-[#181818] border border-accent/40 rounded-md space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-[#F5F5F5] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-accent" />
                        Identified Objects ({roomAnalysis.objects.length})
                      </span>
                      <span className="text-[9px] text-accent font-mono">CV Tagged</span>
                    </div>
                    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                      {roomAnalysis.objects.map((obj) => {
                        const isSelected = selectedCVObjectId === obj.id;
                        const isHovered = hoveredCVObjectId === obj.id;
                        return (
                          <div
                            key={obj.id}
                            onClick={() => selectCVObject(isSelected ? null : obj.id)}
                            onMouseEnter={() => setHoveredCVObject(obj.id)}
                            onMouseLeave={() => setHoveredCVObject(null)}
                            className={`flex items-center justify-between text-[11px] p-2 rounded cursor-pointer transition-all duration-150 border ${
                              isSelected
                                ? 'bg-accent/20 border-accent shadow-md text-[#F5F5F5]'
                                : isHovered
                                ? 'bg-[#292929] border-[#444444] text-[#F5F5F5]'
                                : 'bg-[#202020] border-[#333333] text-[#A1A1AA] hover:bg-[#252525]'
                            }`}
                          >
                            <div className="flex items-center gap-2 truncate">
                              <span
                                className="w-2.5 h-2.5 rounded-full flex-shrink-0 transition-transform"
                                style={{
                                  backgroundColor: obj.color || '#8B5CF6',
                                  transform: isSelected || isHovered ? 'scale(1.25)' : 'scale(1)',
                                }}
                              />
                              <span className="font-medium text-[#F5F5F5] truncate capitalize">
                                {obj.label}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 font-mono text-[10px] text-[#A1A1AA] flex-shrink-0">
                              {obj.areaPercentage ? (
                                <span className="text-[9px] bg-black/40 px-1.5 py-0.5 rounded text-[#A1A1AA]">
                                  {obj.areaPercentage}%
                                </span>
                              ) : null}
                              <span className="text-white/80">{Math.round(obj.confidence * 100)}%</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Detected Surfaces List */}
                <div className="p-3 bg-[#181818] border border-[#333333] rounded-md space-y-2">
                  <span className="text-[11px] font-semibold text-[#F5F5F5]">Detected Room Surfaces</span>
                  <div className="space-y-1.5">
                    {roomAnalysis.surfaces.map((s) => (
                      <div key={s.id} className="flex items-center justify-between text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                          <span className="capitalize text-[#A1A1AA]">{s.label}</span>
                        </div>
                        <span className="font-mono text-[#F5F5F5]">{Math.round(s.areaPercentage)}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
