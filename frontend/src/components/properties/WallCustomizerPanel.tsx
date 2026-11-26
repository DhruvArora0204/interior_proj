import React, { useRef } from 'react';
import {
  Paintbrush,
  Image as ImageIcon,
  RotateCcw,
  Upload,
  Check,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { useEditorStore } from '../../stores/useEditorStore';
import {
  DESIGNER_PAINT_PRESETS,
  WALLPAPER_PRESETS,
  WallpaperPreset,
  PaintColorPreset,
} from '../../utils/wallpaperPresets';

interface WallCustomizerPanelProps {
  compact?: boolean;
}

export const WallCustomizerPanel: React.FC<WallCustomizerPanelProps> = ({ compact = false }) => {
  const {
    wallConfig,
    setWallColor,
    setWallpaper,
    updateWallConfig,
    resetWallConfig,
    roomAnalysis,
  } = useEditorStore();

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Handle custom wallpaper image upload
  const handleCustomWallpaperUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        setWallpaper(dataUrl, file.name.replace(/\.[^/.]+$/, ''));
      }
    };
    reader.readAsDataURL(file);
  };

  const hasWallMask = !!roomAnalysis?.wallMaskUrl;

  return (
    <div className="space-y-4">
      {/* Header & Status Indicator */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Paintbrush className="w-4 h-4 text-accent" />
          <span className="text-xs font-semibold text-[#F5F5F5]">Wall Finishes & Wallpaper</span>
        </div>
        {wallConfig.type !== 'none' && (
          <button
            onClick={resetWallConfig}
            className="flex items-center gap-1 text-[10px] text-[#A1A1AA] hover:text-[#F5F5F5] transition-colors"
            title="Reset to original wall"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {!hasWallMask && (
        <div className="p-2.5 rounded bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] leading-relaxed">
          Upload a room photo or load a preset room to analyze wall surfaces and apply paint or wallpapers.
        </div>
      )}

      {/* Mode Selector Tabs: Paint vs Wallpaper */}
      <div className="grid grid-cols-2 p-1 bg-[#181818] rounded-md border border-[#333333]">
        <button
          onClick={() => {
            if (wallConfig.type !== 'color') {
              setWallColor(wallConfig.color || '#9BAA95');
            }
          }}
          className={`flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded transition-all ${
            wallConfig.type === 'color'
              ? 'bg-accent text-white shadow-sm'
              : 'text-[#A1A1AA] hover:text-[#F5F5F5]'
          }`}
        >
          <Paintbrush className="w-3.5 h-3.5" />
          <span>Designer Paint</span>
        </button>

        <button
          onClick={() => {
            if (wallConfig.type !== 'wallpaper') {
              const defaultPreset = WALLPAPER_PRESETS[0];
              setWallpaper(defaultPreset.patternUrl, defaultPreset.name);
            }
          }}
          className={`flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded transition-all ${
            wallConfig.type === 'wallpaper'
              ? 'bg-accent text-white shadow-sm'
              : 'text-[#A1A1AA] hover:text-[#F5F5F5]'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>Wallpapers</span>
        </button>
      </div>

      {/* SECTION 1: DESIGNER PAINT PALETTE */}
      {wallConfig.type === 'color' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider text-[#A1A1AA] font-semibold">
              Curated Designer Palettes
            </span>
            <div className="flex items-center gap-1.5">
              <label className="relative cursor-pointer flex items-center gap-1 text-[11px] text-accent hover:underline">
                <input
                  type="color"
                  value={wallConfig.color}
                  onChange={(e) => setWallColor(e.target.value)}
                  className="w-4 h-4 rounded cursor-pointer border-0 p-0 bg-transparent opacity-0 absolute inset-0"
                />
                <span
                  className="w-3.5 h-3.5 rounded-full border border-white/20 inline-block"
                  style={{ backgroundColor: wallConfig.color }}
                />
                <span>Custom</span>
              </label>
            </div>
          </div>

          {/* Paint Swatches Grid */}
          <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
            {DESIGNER_PAINT_PRESETS.map((paint) => {
              const isSelected = wallConfig.color.toLowerCase() === paint.hex.toLowerCase();
              return (
                <button
                  key={paint.id}
                  onClick={() => setWallColor(paint.hex)}
                  className={`flex items-center gap-2 p-1.5 rounded text-left transition-all border ${
                    isSelected
                      ? 'bg-accent/20 border-accent text-white shadow-sm ring-1 ring-accent'
                      : 'bg-[#202020] border-[#333333] text-[#A1A1AA] hover:bg-[#252525] hover:text-[#F5F5F5]'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-full border border-white/20 flex-shrink-0 shadow-inner flex items-center justify-center"
                    style={{ backgroundColor: paint.hex }}
                  >
                    {isSelected && <Check className="w-3 h-3 text-black/70 stroke-[3]" />}
                  </span>
                  <div className="truncate">
                    <div className="text-[11px] font-medium text-[#F5F5F5] truncate leading-tight">
                      {paint.name}
                    </div>
                    <div className="text-[9px] text-[#A1A1AA] truncate">
                      {paint.finish} • {paint.hex}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 2: WALLPAPER LIBRARY */}
      {wallConfig.type === 'wallpaper' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider text-[#A1A1AA] font-semibold">
              Designer Wallpapers
            </span>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1 text-[11px] text-accent hover:underline cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              <span>Upload Custom</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png, image/jpeg, image/webp"
              onChange={handleCustomWallpaperUpload}
              className="hidden"
            />
          </div>

          {/* Wallpapers Grid */}
          <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
            {WALLPAPER_PRESETS.map((wp) => {
              const isSelected = wallConfig.wallpaperUrl === wp.patternUrl;
              return (
                <button
                  key={wp.id}
                  onClick={() => {
                    setWallpaper(wp.patternUrl, wp.name);
                    updateWallConfig({ patternScale: wp.defaultScale });
                  }}
                  className={`group relative flex flex-col p-2 rounded text-left transition-all border overflow-hidden ${
                    isSelected
                      ? 'bg-accent/20 border-accent text-white shadow-sm ring-1 ring-accent'
                      : 'bg-[#202020] border-[#333333] text-[#A1A1AA] hover:bg-[#252525] hover:text-[#F5F5F5]'
                  }`}
                >
                  <div
                    className="w-full h-16 rounded mb-1.5 border border-white/10 overflow-hidden shadow-inner flex items-center justify-center transition-transform group-hover:scale-105"
                    style={{
                      backgroundImage: `url(${wp.patternUrl})`,
                      backgroundRepeat: 'repeat',
                      backgroundSize: '40px',
                    }}
                  >
                    {isSelected && (
                      <div className="w-5 h-5 rounded-full bg-accent text-white flex items-center justify-center shadow-md">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </div>
                    )}
                  </div>
                  <span className="text-[11px] font-medium text-[#F5F5F5] truncate w-full">
                    {wp.name}
                  </span>
                  <span className="text-[9px] text-[#A1A1AA] capitalize">
                    {wp.category}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Pattern Scale Slider */}
          <div className="space-y-1 bg-[#181818] p-2.5 rounded border border-[#333333]">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#A1A1AA]">Pattern Repeat Scale</span>
              <span className="font-mono text-[#F5F5F5]">{wallConfig.patternScale || 180}px</span>
            </div>
            <input
              type="range"
              min={60}
              max={360}
              step={10}
              value={wallConfig.patternScale || 180}
              onChange={(e) => updateWallConfig({ patternScale: Number(e.target.value) })}
              className="w-full accent-accent"
            />
          </div>
        </div>
      )}

      {/* SECTION 3: FINE-TUNING CONTROLS (OPACITY & BLEND MODE) */}
      {wallConfig.type !== 'none' && (
        <div className="space-y-2 bg-[#181818] p-3 rounded-md border border-[#333333]">
          <span className="text-[10px] uppercase tracking-wider text-[#A1A1AA] font-semibold block mb-1">
            Surface Finish & Lighting Blend
          </span>

          {/* Opacity Slider */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#A1A1AA]">Finish Opacity</span>
              <span className="font-mono text-[#F5F5F5]">
                {Math.round((wallConfig.opacity || 0.85) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1.0}
              step={0.05}
              value={wallConfig.opacity || 0.85}
              onChange={(e) => updateWallConfig({ opacity: Number(e.target.value) })}
              className="w-full accent-accent"
            />
          </div>

          {/* Blend Mode Selector */}
          <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#292929]">
            <span className="text-[#A1A1AA]">Room Shadow Blending</span>
            <select
              value={wallConfig.blendMode || 'multiply'}
              onChange={(e) => updateWallConfig({ blendMode: e.target.value as any })}
              className="bg-[#202020] text-[#F5F5F5] border border-[#444444] rounded px-1.5 py-0.5 text-[10px] outline-none"
            >
              <option value="multiply">Natural Shadow (Multiply)</option>
              <option value="overlay">Vibrant Rich (Overlay)</option>
              <option value="soft-light">Subtle Wash (Soft-Light)</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
};
