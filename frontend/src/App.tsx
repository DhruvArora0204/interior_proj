import React, { useEffect } from 'react';
import { TopNavbar } from './components/layout/TopNavbar';
import { LeftSidebar } from './components/layout/LeftSidebar';
import { RightPropertiesPanel } from './components/properties/RightPropertiesPanel';
import { AIAssistantDrawer } from './components/assistant/AIAssistantDrawer';
import { GenerateModal } from './components/generation/GenerateModal';
import { RoomCanvas } from './components/canvas/RoomCanvas';
import { Spatial3DCanvas } from './components/canvas/Spatial3DCanvas';
import { useEditorStore } from './stores/useEditorStore';

export const App: React.FC = () => {
  const {
    undo,
    redo,
    removeObject,
    selectedObjectId,
    selectObject,
    setActiveTool,
    viewMode,
  } = useEditorStore();

  // Keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input or textarea
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }

      // Undo / Redo
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        e.preventDefault();
        redo();
      }

      // Delete selected object
      else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedObjectId) {
        e.preventDefault();
        removeObject(selectedObjectId);
      }

      // Deselect
      else if (e.key === 'Escape') {
        selectObject(null);
      }

      // Tool shortcuts
      else if (e.key.toLowerCase() === 'v') {
        setActiveTool('select');
      } else if (e.key.toLowerCase() === 'h') {
        setActiveTool('hand');
      } else if (e.key.toLowerCase() === 's') {
        setActiveTool('surface');
      } else if (e.key.toLowerCase() === 'l') {
        setActiveTool('lighting');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo, removeObject, selectedObjectId, selectObject, setActiveTool]);

  return (
    <div className="flex flex-col h-screen w-screen bg-[#181818] text-[#F5F5F5] overflow-hidden select-none">
      {/* Top Navbar */}
      <TopNavbar />

      {/* Main Studio Body: Left Sidebar + Central Canvas + Right Properties */}
      <div className="flex flex-1 overflow-hidden relative">
        <LeftSidebar />
        {viewMode === '3d' ? <Spatial3DCanvas /> : <RoomCanvas />}
        <RightPropertiesPanel />

        {/* Collapsible Floating / Overlay Panels */}
        <AIAssistantDrawer />
        <GenerateModal />
      </div>
    </div>
  );
};
