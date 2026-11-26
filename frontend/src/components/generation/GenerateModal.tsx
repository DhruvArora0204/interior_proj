import React, { useState } from 'react';
import { X, Sparkles, Download, Wand2, Sliders, RefreshCw, Check } from 'lucide-react';
import { useEditorStore } from '../../stores/useEditorStore';
import { api } from '../../services/api';

export const GenerateModal: React.FC = () => {
  const {
    isGenerateModalOpen,
    setGenerateModalOpen,
    isGenerating,
    setIsGenerating,
    generationResult,
    setGenerationResult,
    roomImageUrl,
    objects,
    projectId,
  } = useEditorStore();

  const [prompt, setPrompt] = useState('Photorealistic interior redesign, balanced ambient warm lighting, crisp architectural details, clean surfaces');
  const [selectedStyle, setSelectedStyle] = useState('modern_warm');
  const [sliderPosition, setSliderPosition] = useState(50); // Split comparison slider (0 to 100%)

  if (!isGenerateModalOpen) return null;

  const handleGenerate = async () => {
    try {
      setIsGenerating(true);
      const res = await api.generateDesign({
        projectId,
        prompt,
        style: selectedStyle,
        objects,
      });
      setGenerationResult(res);
    } catch (err: any) {
      console.error(err);
      setIsGenerating(false);
      alert('Generation error: ' + (err.message || 'Check backend configuration'));
    }
  };

  const handleDownload = () => {
    if (!generationResult) return;
    const a = document.createElement('a');
    a.href = generationResult.afterImageUrl;
    a.download = `lumaspace-design-${Date.now()}.png`;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-6 select-none">
      <div className="bg-[#202020] border border-[#333333] rounded-lg max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-[#333333] flex items-center justify-between bg-[#181818]">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-accent flex items-center justify-center shadow-sm shadow-accent/40">
              <Wand2 className="w-3.5 h-3.5 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#F5F5F5]">Final Photorealistic Synthesis</h2>
              <p className="text-[11px] text-[#A1A1AA]">
                Synthesizes room geometry, added objects, and simulated lighting into a cohesive render.
              </p>
            </div>
          </div>
          <button
            onClick={() => setGenerateModalOpen(false)}
            className="p-1 text-[#A1A1AA] hover:text-[#F5F5F5] rounded hover:bg-[#292929]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left: Preview & Interactive Slider */}
          <div className="flex flex-col items-center justify-center bg-[#181818] border border-[#333333] rounded-lg p-2 min-h-[300px] relative overflow-hidden">
            {generationResult ? (
              <div className="relative w-full h-[320px] overflow-hidden rounded select-none cursor-ew-resize">
                {/* Before Image */}
                <img
                  src={generationResult.beforeImageUrl || roomImageUrl || ''}
                  alt="Original Room"
                  className="absolute inset-0 w-full h-full object-cover"
                />

                {/* After Image (clipped) */}
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ width: `${sliderPosition}%` }}
                >
                  <img
                    src={generationResult.afterImageUrl}
                    alt="Redesigned Room"
                    className="absolute inset-0 w-full h-full object-cover"
                    style={{ width: '100%', maxWidth: 'none' }}
                  />
                </div>

                {/* Vertical Divider line */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-white shadow-lg pointer-events-none"
                  style={{ left: `${sliderPosition}%` }}
                >
                  <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-accent border-2 border-white flex items-center justify-center text-[10px] text-white font-bold">
                    ⟷
                  </div>
                </div>

                {/* Interactive Slider Input */}
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={sliderPosition}
                  onChange={(e) => setSliderPosition(Number(e.target.value))}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
                />

                {/* Badges */}
                <span className="absolute bottom-2 left-2 px-1.5 py-0.5 bg-black/60 rounded text-[10px] text-white">
                  Redesign ({sliderPosition}%)
                </span>
                <span className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-black/60 rounded text-[10px] text-white">
                  Original
                </span>
              </div>
            ) : (
              <div className="w-full h-[320px] rounded bg-[#121212] flex flex-col items-center justify-center text-[#A1A1AA] text-xs">
                {roomImageUrl ? (
                  <img
                    src={roomImageUrl}
                    alt="Current Room"
                    className="w-full h-full object-cover rounded opacity-70"
                  />
                ) : (
                  <span>Upload a room photograph first</span>
                )}
              </div>
            )}
          </div>

          {/* Right: Controls & Parameters */}
          <div className="space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-[#F5F5F5] block mb-1">
                  Design Aesthetics & Prompt
                </label>
                <textarea
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  className="w-full bg-[#181818] border border-[#333333] rounded p-2 text-xs text-[#F5F5F5] outline-none focus:border-accent"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#F5F5F5] block mb-1">
                  Interior Style Archetype
                </label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    { id: 'modern_warm', label: 'Modern Warm' },
                    { id: 'scandinavian', label: 'Scandinavian Minimal' },
                    { id: 'industrial', label: 'Urban Industrial' },
                    { id: 'contemporary', label: 'Luxury Contemporary' },
                  ].map((style) => (
                    <button
                      key={style.id}
                      onClick={() => setSelectedStyle(style.id)}
                      className={`p-2 rounded border text-left transition-colors ${
                        selectedStyle === style.id
                          ? 'border-accent bg-accent/20 text-[#F5F5F5]'
                          : 'border-[#333333] bg-[#181818] text-[#A1A1AA] hover:text-[#F5F5F5]'
                      }`}
                    >
                      {style.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-[#181818] border border-[#333333] rounded text-[11px] text-[#A1A1AA] space-y-1">
                <div className="text-[#F5F5F5] font-semibold">Active Composition:</div>
                <div>• User-positioned objects: {objects.length}</div>
                <div>• Simulated light sources: {objects.filter((o) => o.lightConfig?.enabled).length}</div>
                <div>• Geometry & walls preserved via semantic conditioning</div>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <button
                onClick={handleGenerate}
                disabled={isGenerating || !roomImageUrl}
                className="w-full py-2.5 bg-accent hover:bg-accent-hover text-white text-xs font-medium rounded-md flex items-center justify-center gap-2 shadow-md shadow-accent/30 transition-all disabled:opacity-40"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Synthesizing Final Interior...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Synthesize Photorealistic Design</span>
                  </>
                )}
              </button>

              {generationResult && (
                <button
                  onClick={handleDownload}
                  className="w-full py-2 bg-[#292929] hover:bg-[#333333] border border-[#333333] text-[#F5F5F5] text-xs font-medium rounded flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export High-Res Visualization</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
