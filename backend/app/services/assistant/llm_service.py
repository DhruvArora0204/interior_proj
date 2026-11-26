import os
import json
from typing import Dict, Any, Optional
from app.core.config import settings

class AIAssistantService:
    def __init__(self):
        self.gemini_key = settings.GEMINI_API_KEY
        self.openai_key = settings.OPENAI_API_KEY

    def chat(self, message: str, context: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """
        Multimodal conversational interior design assistant.
        Returns:
            reply: natural language explanation
            action: optional structured JSON command for editor
        """
        # If Gemini API key is configured, use Gemini
        if self.gemini_key:
            try:
                import google.generativeai as genai
                genai.configure(api_key=self.gemini_key)
                model = genai.GenerativeModel("gemini-1.5-flash")

                system_prompt = (
                    "You are LumaSpace AI, an elite interior designer and lighting specialist. "
                    "Analyze the user's room and design request. Provide an inspiring, practical 2-3 sentence recommendation. "
                    "If recommending a lighting change (e.g. 2700K or 3000K warm white, or intensity change), format a structured action."
                )

                prompt = f"{system_prompt}\nContext: {json.dumps(context or {})}\nUser: {message}"
                response = model.generate_content(prompt)
                reply_text = response.text
                action = self._infer_action_from_text(reply_text, message)
                return {"reply": reply_text, "action": action}
            except Exception as e:
                print(f"[AI Assistant] Gemini call error: {e}")

        # Intelligent rule-based contextual generator
        lower_msg = message.lower()
        if "cozy" in lower_msg or "warm" in lower_msg or "evening" in lower_msg:
            return {
                "reply": "To create a warm, inviting sanctuary, I recommend shifting your primary lighting to a soft 2700K Warm White with subtle 65% intensity. This bathes the walls in gentle illumination and complements the room surfaces.",
                "action": {
                    "id": "act_lighting_warm",
                    "type": "update_light",
                    "title": "Apply Warm White (2700K)",
                    "description": "Adjusts light temperature to 2700K Warm White with 65% ambient intensity.",
                    "payload": {
                        "temperature": 2700,
                        "intensity": 65,
                        "color": "#FFAE57",
                    },
                    "status": "pending",
                },
            }
        elif "modern" in lower_msg or "bright" in lower_msg or "kitchen" in lower_msg:
            return {
                "reply": "For a sleek, contemporary atmosphere, I suggest a crisp 4000K Neutral White at 80% intensity. This sharpens edge contours and highlights clean furniture silhouettes without creating harsh glare.",
                "action": {
                    "id": "act_lighting_neutral",
                    "type": "update_light",
                    "title": "Apply Modern Neutral White (4000K)",
                    "description": "Sets crisp 4000K neutral daylight balance.",
                    "payload": {
                        "temperature": 4000,
                        "intensity": 80,
                        "color": "#FFEEDB",
                    },
                    "status": "pending",
                },
            }
        elif "color" in lower_msg or "wall" in lower_msg or "palette" in lower_msg:
            return {
                "reply": "I recommend a soothing transitional palette: Alabaster White (#F4F1EA) as your primary wall color, paired with a Warm Greige (#D6CEBE) accent wall to give the room depth and warmth.",
                "action": {
                    "id": "act_wall_color",
                    "type": "suggest_wall_color",
                    "title": "Suggested Warm Greige Palette",
                    "description": "Alabaster White (#F4F1EA) and Warm Greige (#D6CEBE).",
                    "payload": {
                        "primaryColor": "#F4F1EA",
                        "accentColor": "#D6CEBE",
                    },
                    "status": "pending",
                },
            }
        else:
            return {
                "reply": "I have analyzed your room composition. For optimal balance, ensure key seating faces the natural light source, and introduce layered lighting—combining an overhead ceiling fixture with a dedicated floor reading lamp.",
                "action": {
                    "id": "act_balance_light",
                    "type": "update_light",
                    "title": "Balance Ambient Illumination",
                    "description": "Calibrates balanced 3000K soft white lighting across the room.",
                    "payload": {
                        "temperature": 3000,
                        "intensity": 75,
                        "color": "#FFBD6D",
                    },
                    "status": "pending",
                },
            }

    def _infer_action_from_text(self, reply: str, user_msg: str) -> Optional[Dict[str, Any]]:
        if "2700" in reply:
            return {
                "id": "act_2700",
                "type": "update_light",
                "title": "Apply Warm White (2700K)",
                "description": "Adjusts light temperature to 2700K.",
                "payload": {"temperature": 2700, "intensity": 70, "color": "#FFAE57"},
                "status": "pending",
            }
        elif "3000" in reply:
            return {
                "id": "act_3000",
                "type": "update_light",
                "title": "Apply Soft Warm (3000K)",
                "description": "Adjusts light temperature to 3000K.",
                "payload": {"temperature": 3000, "intensity": 75, "color": "#FFBD6D"},
                "status": "pending",
            }
        return None

assistant_service = AIAssistantService()
