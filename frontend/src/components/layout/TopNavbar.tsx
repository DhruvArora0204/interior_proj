import React, { useState } from 'react';
import {
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Sparkles,
  Bot,
  Layers,
  Wand2,
  Download,
  FolderOpen,
  Box,
  Square,
} from 'lucide-react';
import { useEditorStore } from '../../stores/useEditorStore';

export const TopNavbar: React.FC = () => {
  const {
    projectName,
    setProjectName,
    undo,
    redo,
    history,
    zoom,
    setZoom,
    resetView,
    isAssistantOpen,
    setAssistantOpen,
    setGenerateModalOpen,
    roomImageUrl,
    viewMode,
    setViewMode,
    setToggle,
  } = useEditorStore();

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState(projectName);

  const handleTitleSubmit = () => {
    setIsEditingTitle(false);
    if (titleValue.trim()) {
      setProjectName(titleValue.trim());
    } else {
      setTitleValue(projectName);
    }
  };

  return (
    <header className="h-12 bg-[#181818] border-b border-[#333333] px-3 flex items-center justify-between z-30 select-none">
      {/* Brand & Project Info */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 pr-3 border-r border-[#333333]">
          <div className="w-6 h-6 rounded-md bg-accent flex items-center justify-center shadow-sm shadow-accent/40">
            <Sparkles className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="font-semibold text-sm tracking-tight text-[#F5F5F5]">
            Luma<span className="text-accent">Space</span>
          </span>
        </div>

        {/* Project Name editable */}
        {isEditingTitle ? (
          <input
            type="text"
            value={titleValue}
            onChange={(e) => setTitleValue(e.target.value)}
            onBlur={handleTitleSubmit}
            onKeyDown={(e) => e.key === 'Enter' && handleTitleSubmit()}
            autoFocus
            className="bg-[#292929] border border-accent text-xs rounded px-2 py-1 text-[#F5F5F5] outline-none"
          />
        ) : (
          <button
            onClick={() => {
              setTitleValue(projectName);
              setIsEditingTitle(true);
            }}
            className="text-xs text-[#A1A1AA] hover:text-[#F5F5F5] font-medium px-2 py-1 rounded hover:bg-[#202020] transition-colors"
            title="Click to rename project"
          >
            {projectName}
          </button>
        )}
      </div>

      {/* History & Zoom Controls */}
      <div className="flex items-center gap-1 bg-[#202020] border border-[#333333] rounded-md px-1.5 py-0.5">
        <button
          onClick={undo}
          disabled={history.past.length === 0}
          className="p-1 rounded text-[#A1A1AA] hover:text-[#F5F5F5] disabled:opacity-30 disabled:hover:text-[#A1A1AA] transition-colors"
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={redo}
          disabled={history.future.length === 0}
          className="p-1 rounded text-[#A1A1AA] hover:text-[#F5F5F5] disabled:opacity-30 disabled:hover:text-[#A1A1AA] transition-colors"
          title="Redo (Ctrl+Y)"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        <div className="w-[1px] h-3 bg-[#333333] mx-1" />

        <button
          onClick={() => setZoom((z) => Math.max(0.25, z - 0.1))}
          className="p-1 rounded text-[#A1A1AA] hover:text-[#F5F5F5] transition-colors"
          title="Zoom Out"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="text-[11px] font-mono text-[#A1A1AA] min-w-[42px] text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          onClick={() => setZoom((z) => Math.min(3, z + 0.1))}
          className="p-1 rounded text-[#A1A1AA] hover:text-[#F5F5F5] transition-colors"
          title="Zoom In"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={resetView}
          className="p-1 rounded text-[#A1A1AA] hover:text-[#F5F5F5] transition-colors ml-0.5"
          title="Reset Zoom & Pan"
        >
          <Maximize2 className="w-3 h-3" />
        </button>
      </div>

      {/* 3-Way View Mode Switcher */}
      <div className="flex items-center bg-[#202020] border border-[#333333] rounded-lg p-0.5 shadow-inner">
        <button
          onClick={() => {
            setViewMode('2d');
            setToggle('showObjects', false);
            setToggle('showSurfaces', false);
          }}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all ${
            viewMode === '2d'
              ? 'bg-[#2E2E32] text-white shadow-sm'
              : 'text-[#A1A1AA] hover:text-[#E4E4E7]'
          }`}
          title="2D Studio Canvas (Standard Editing & Stacking)"
        >
          <Square className="w-3.5 h-3.5" />
          <span>2D Canvas</span>
        </button>

        <button
          onClick={() => {
            setViewMode('masks');
            setToggle('showObjects', true);
            setToggle('showSurfaces', true);
          }}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all ${
            viewMode === 'masks'
              ? 'bg-[#2E2E32] text-accent shadow-sm'
              : 'text-[#A1A1AA] hover:text-[#E4E4E7]'
          }`}
          title="Object Detection Silhouettes & Surface Masks"
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Masks & CV</span>
        </button>

        <button
          onClick={() => setViewMode('3d')}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all ${
            viewMode === '3d'
              ? 'bg-accent text-white shadow-sm shadow-accent/40 font-semibold'
              : 'text-[#A1A1AA] hover:text-[#E4E4E7]'
          }`}
          title="2.5D Reconstructed Spatial Scene (Three.js Orbit & Snapping)"
        >
          <Box className="w-3.5 h-3.5" />
          <span>2.5D Spatial</span>
        </button>
      </div>

      {/* Right Action Buttons */}
      <div className="flex items-center gap-2">
        {/* AI Assistant Toggle */}
        <button
          onClick={() => setAssistantOpen(!isAssistantOpen)}
          className={`flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md font-medium transition-all ${
            isAssistantOpen
              ? 'bg-accent/20 border border-accent text-accent'
              : 'bg-[#202020] border border-[#333333] text-[#F5F5F5] hover:border-[#444444]'
          }`}
        >
          <Bot className="w-3.5 h-3.5 text-accent" />
          <span>AI Designer</span>
        </button>

        {/* Generate Final Design Button */}
        <button
          onClick={() => setGenerateModalOpen(true)}
          disabled={!roomImageUrl}
          className="flex items-center gap-1.5 px-3 py-1 bg-accent hover:bg-accent-hover text-white text-xs font-medium rounded-md shadow-sm shadow-accent/30 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Wand2 className="w-3.5 h-3.5" />
          <span>Generate Design</span>
        </button>
      </div>
    </header>
  );
};
