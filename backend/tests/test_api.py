import os
import sys
import unittest
from pathlib import Path
from fastapi.testclient import TestClient

# Add app to path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.main import app
from app.core.config import settings

client = TestClient(app)

class TestLumaSpaceBackend(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Create sample test room image if it doesn't exist
        cls.sample_path = str(settings.STORAGE_DIR / "uploads" / "sample_room.jpg")
        if not os.path.exists(cls.sample_path):
            from app.utils.create_sample import create_sample_room
            create_sample_room(cls.sample_path)

    def test_01_health_check(self):
        res = client.get("/health")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["status"], "healthy")
        self.assertEqual(data["service"], "LumaSpace")

    def test_02_room_upload_and_analysis(self):
        # Upload room photograph
        with open(self.sample_path, "rb") as f:
            upload_res = client.post(
                "/api/room/upload",
                files={"file": ("sample_room.jpg", f, "image/jpeg")},
            )
        self.assertEqual(upload_res.status_code, 200)
        upload_data = upload_res.json()
        project_id = upload_data["projectId"]
        self.assertTrue(project_id.startswith("proj_"))
        self.assertGreater(upload_data["width"], 0)
        self.assertGreater(upload_data["height"], 0)

        # Run spatial analysis
        analyze_res = client.post(f"/api/room/analyze/{project_id}")
        self.assertEqual(analyze_res.status_code, 200)
        analysis_data = analyze_res.json()
        self.assertEqual(analysis_data["id"], project_id)
        self.assertIn("depth_map_url", analysis_data)
        self.assertIn("edge_map_url", analysis_data)
        self.assertIn("surface_mask_composite_url", analysis_data)
        self.assertGreater(len(analysis_data["surfaces"]), 0)
        self.assertIsNotNone(analysis_data["horizon_y"])

    def test_03_heuristic_placement_recommendations(self):
        req_payload = {
            "project_id": "proj_test_room",
            "category": "furniture",
            "width": 180,
            "height": 100,
        }
        res = client.post("/api/recommendations", json=req_payload)
        self.assertEqual(res.status_code, 200)
        recs = res.json()
        self.assertGreater(len(recs), 0)
        for rec in recs:
            self.assertIn("score", rec)
            self.assertIn("breakdown", rec)
            self.assertGreaterEqual(rec["score"], 0.0)
            self.assertLessEqual(rec["score"], 1.0)
            self.assertEqual(rec["snapped_surface"], "floor")

    def test_04_object_classification(self):
        with open(self.sample_path, "rb") as f:
            res = client.post(
                "/api/objects/classify",
                files={"file": ("chandelier_light.png", f, "image/png")},
            )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("category", data)
        self.assertIn("confidence", data)
        self.assertGreaterEqual(data["confidence"], 0.5)

    def test_05_assistant_chat(self):
        payload = {
            "project_id": "proj_test_room",
            "message": "Make this room warmer and recommend cozy evening lighting.",
            "context": {"objects": []},
        }
        res = client.post("/api/assistant/chat", json=payload)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("reply", data)
        self.assertIn("action", data)
        if data["action"]:
            self.assertEqual(data["action"]["type"], "update_light")
            self.assertIn("temperature", data["action"]["payload"])

    def test_06_image_generation(self):
        payload = {
            "project_id": "proj_test_room",
            "prompt": "Modern Scandinavian living room with warm ambient glow",
            "style": "modern_warm",
            "objects": [
                {
                    "name": "Floor Lamp",
                    "category": "floor_lamp",
                    "x": 300,
                    "y": 400,
                    "width": 100,
                    "height": 200,
                    "zIndex": 1,
                    "lightConfig": {
                        "enabled": True,
                        "type": "floor_lamp",
                        "intensity": 80,
                        "temperature": 2700,
                        "color": "#FFAE57",
                    },
                }
            ],
        }
        res = client.post("/api/generate", json=payload)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("after_image_url", data)
        self.assertTrue(data["id"].startswith("gen_"))

if __name__ == "__main__":
    unittest.main()
