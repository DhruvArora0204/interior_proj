import React, { useState } from 'react';
import { Bot, Send, Sparkles, Check, X, RefreshCw } from 'lucide-react';
import { useEditorStore } from '../../stores/useEditorStore';
import { api } from '../../services/api';

const QUICK_SUGGESTIONS = [
  'Make this room look more modern and cozy.',
  'Recommend warm white lighting for an evening vibe.',
  'Where should I place the sofa and coffee table?',
  'Suggest a complementary wall color palette.',
];

export const AIAssistantDrawer: React.FC = () => {
  const {
    isAssistantOpen,
    setAssistantOpen,
    assistantMessages,
    addAssistantMessage,
    isAssistantThinking,
    setAssistantThinking,
    updateAssistantActionStatus,
    objects,
    updateObject,
    updateLightConfig,
    setWallColor,
    roomAnalysis,
    projectId,
  } = useEditorStore();

  const [input, setInput] = useState('');

  if (!isAssistantOpen) return null;

  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend || input;
    if (!text.trim() || isAssistantThinking) return;

    addAssistantMessage({
      role: 'user',
      content: text,
    });
    setInput('');
    setAssistantThinking(true);

    try {
      // Gather context for the assistant
      const context = {
        objects: objects.map((o) => ({
          name: o.name,
          category: o.category,
          x: Math.round(o.x),
          y: Math.round(o.y),
          lightConfig: o.lightConfig,
        })),
        surfaces: roomAnalysis?.surfaces.map((s) => ({ label: s.label, area: s.areaPercentage })),
      };

      const res = await api.sendAssistantChat({
        projectId,
        message: text,
        context,
      });

      addAssistantMessage({
        role: 'assistant',
        content: res.reply,
        action: res.action,
      });
    } catch (err: any) {
      console.error(err);
      addAssistantMessage({
        role: 'assistant',
        content:
          'I recommend a warm ambient lighting arrangement at 3000K Kelvin with a cozy accent floor lamp to balance the room depth. (Connect LLM API key in `.env` for dynamic conversational completions).',
      });
    } finally {
      setAssistantThinking(false);
    }
  };

  const handleApplyAction = (msgId: string, action: any) => {
    updateAssistantActionStatus(msgId, 'accepted');

    if (action.type === 'update_light') {
      const targetObj = objects.find((o) => o.category.includes('light') || o.category.includes('lamp'));
      if (targetObj) {
        updateLightConfig(targetObj.id, action.payload);
      }
    } else if (action.type === 'move_object') {
      if (action.payload?.id) {
        updateObject(action.payload.id, { x: action.payload.x, y: action.payload.y });
      }
    } else if (action.type === 'suggest_wall_color') {
      const color = action.payload?.color || action.color || action.payload?.hex;
      if (color) {
        setWallColor(color);
      }
    }
  };

  return (
    <div className="absolute right-72 top-12 bottom-0 w-80 bg-[#181818]/95 backdrop-blur border-l border-[#333333] shadow-2xl flex flex-col z-30 select-none">
      {/* Header */}
      <div className="p-3 border-b border-[#333333] flex items-center justify-between bg-[#202020]">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded bg-accent/20 flex items-center justify-center">
            <Bot className="w-3.5 h-3.5 text-accent" />
          </div>
          <span className="text-xs font-semibold text-[#F5F5F5]">AI Interior Assistant</span>
        </div>
        <button
          onClick={() => setAssistantOpen(false)}
          className="text-[#A1A1AA] hover:text-[#F5F5F5] p-1 rounded hover:bg-[#292929]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {assistantMessages.map((msg) => (
          <div
            key={msg.id}
            className={`p-2.5 rounded-lg text-xs leading-relaxed ${
              msg.role === 'user'
                ? 'bg-accent/20 border border-accent/40 text-[#F5F5F5] ml-4'
                : 'bg-[#202020] border border-[#333333] text-[#F5F5F5] mr-2'
            }`}
          >
            <div className="whitespace-pre-wrap">{msg.content}</div>

            {/* Action Card if assistant returned structured JSON */}
            {msg.action && (
              <div className="mt-2.5 p-2 bg-[#292929] border border-[#333333] rounded-md space-y-1.5">
                <div className="font-semibold text-accent text-[11px] flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  {msg.action.title}
                </div>
                <div className="text-[10px] text-[#A1A1AA]">{msg.action.description}</div>

                <div className="flex items-center gap-1.5 pt-1">
                  {msg.action.status === 'pending' ? (
                    <>
                      <button
                        onClick={() => handleApplyAction(msg.id, msg.action)}
                        className="flex-1 py-1 bg-accent hover:bg-accent-hover text-white text-[10px] font-medium rounded flex items-center justify-center gap-1 transition-colors"
                      >
                        <Check className="w-3 h-3" />
                        Apply Modification
                      </button>
                      <button
                        onClick={() => updateAssistantActionStatus(msg.id, 'rejected')}
                        className="px-2 py-1 bg-[#181818] hover:bg-[#222222] text-[#A1A1AA] text-[10px] rounded transition-colors"
                      >
                        Decline
                      </button>
                    </>
                  ) : (
                    <span className="text-[10px] text-green-400 font-medium flex items-center gap-1">
                      <Check className="w-3 h-3" />
                      {msg.action.status === 'accepted' ? 'Applied to canvas' : 'Declined'}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}

        {isAssistantThinking && (
          <div className="p-2.5 rounded-lg bg-[#202020] border border-[#333333] text-xs text-[#A1A1AA] flex items-center gap-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-accent" />
            <span>Analyzing room geometry and lighting conditions...</span>
          </div>
        )}
      </div>

      {/* Quick Prompts */}
      <div className="px-3 py-2 border-t border-[#333333] bg-[#202020]/50 space-y-1.5">
        <span className="text-[10px] text-[#A1A1AA] uppercase tracking-wider font-semibold block">
          Suggestions
        </span>
        <div className="flex flex-wrap gap-1">
          {QUICK_SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => handleSendMessage(s)}
              className="text-[10px] text-[#A1A1AA] hover:text-[#F5F5F5] bg-[#292929] hover:bg-[#333333] px-2 py-0.5 rounded truncate max-w-full text-left transition-colors"
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Input */}
      <div className="p-2.5 border-t border-[#333333] bg-[#202020] flex items-center gap-1.5">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
          placeholder="Ask for design advice..."
          className="flex-1 bg-[#181818] border border-[#333333] text-xs text-[#F5F5F5] rounded px-2.5 py-1.5 outline-none focus:border-accent"
        />
        <button
          onClick={() => handleSendMessage()}
          disabled={!input.trim()}
          className="p-1.5 bg-accent hover:bg-accent-hover text-white rounded disabled:opacity-40 transition-colors"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
