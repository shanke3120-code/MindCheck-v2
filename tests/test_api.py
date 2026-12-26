"""Endpoint and model-mapping checks for MindCheck (run with python -m unittest)."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import app as mindcheck  # noqa: E402


class PredictApiTests(unittest.TestCase):
    def setUp(self):
        self.client = mindcheck.app.test_client()

    def predict(self, answers):
        return self.client.post("/api/predict", json={"answers": answers})

    def test_home_page_renders(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Know your stress load", response.data)
        self.assertIn(b"checkin-form", response.data)

    def test_health_reports_model(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"status": "ok", "trees": 200})

    def test_sample_profiles_cover_all_three_bands(self):
        expected = {"thriving": "low", "stretched": "medium", "overwhelmed": "high"}
        for sample in mindcheck.SAMPLES:
            with self.subTest(sample=sample["id"]):
                response = self.predict(sample["answers"])
                self.assertEqual(response.status_code, 200)
                data = response.get_json()
                self.assertEqual(data["band"], expected[sample["id"]])
                self.assertAlmostEqual(
                    sum(data["probabilities"].values()), 100.0, delta=0.3
                )
                self.assertAlmostEqual(
                    data["probabilities"][data["band"]], data["confidence"], delta=0.1
                )

    def test_thriving_profile_flags_nothing(self):
        data = self.predict(mindcheck.SAMPLES[0]["answers"]).get_json()
        self.assertEqual(data["signals"], [])
        self.assertEqual([item["id"] for item in data["plan"]], ["steady"])

    def test_overwhelmed_profile_flags_core_areas(self):
        data = self.predict(mindcheck.SAMPLES[2]["answers"]).get_json()
        flagged = {signal["label"] for signal in data["signals"]}
        self.assertIn("Very high anxiety", flagged)
        self.assertIn("Bullying or harassment", flagged)
        self.assertIn("Low social support", flagged)
        plan_ids = {item["id"] for item in data["plan"]}
        self.assertTrue({"sleep", "anxiety", "mood", "social"} <= plan_ids)

    def test_missing_answers_rejected(self):
        response = self.predict({"anxiety": 2})
        self.assertEqual(response.status_code, 400)
        self.assertIn("missing or invalid", response.get_json()["error"])

    def test_out_of_range_answer_rejected(self):
        answers = dict(mindcheck.SAMPLES[0]["answers"])
        answers["anxiety"] = 99
        response = self.predict(answers)
        self.assertEqual(response.status_code, 400)
        self.assertIn("anxiety is out of range", response.get_json()["error"])

    def test_non_integer_answer_rejected(self):
        answers = dict(mindcheck.SAMPLES[0]["answers"])
        answers["depression"] = True
        response = self.predict(answers)
        self.assertEqual(response.status_code, 400)

        answers["depression"] = "2"
        response = self.predict(answers)
        self.assertEqual(response.status_code, 400)

    def test_missing_body_rejected(self):
        response = self.client.post("/api/predict", data="not json")
        self.assertEqual(response.status_code, 400)

    def test_model_input_follows_training_column_order(self):
        answers = {q["id"]: 0 for q in mindcheck.QUESTIONS}
        answers["anxiety"] = 5  # Always -> 20
        answers["bullying"] = 4  # Very often -> 4
        row = mindcheck.model_input(answers)[0]
        self.assertEqual(len(row), len(mindcheck.FEATURE_ORDER))
        self.assertEqual(row[mindcheck.FEATURE_ORDER.index("anxiety_level")], 20)
        self.assertEqual(row[mindcheck.FEATURE_ORDER.index("bullying")], 4)


if __name__ == "__main__":
    unittest.main()
