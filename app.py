"""MindCheck — a student stress and burnout screener.

Serves a single-page check-in and exposes ``POST /api/predict``, which runs the
trained scikit-learn random forest (``model/stress_predictor_model.pkl``) on the
submitted answers and returns a stress band, class probabilities, elevated
signals and a short action plan.

Run locally:
    python app.py          # http://localhost:5000
"""

from __future__ import annotations

import os
import pickle
import warnings
from pathlib import Path

import numpy as np
from flask import Flask, jsonify, render_template, request

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "model" / "stress_predictor_model.pkl"

# Column order used when the model was trained (see notebook/).
FEATURE_ORDER = (
    "anxiety_level",
    "self_esteem",
    "mental_health_history",
    "depression",
    "headache",
    "blood_pressure",
    "sleep_quality",
    "breathing_problem",
    "noise_level",
    "living_conditions",
    "safety",
    "basic_needs",
    "academic_performance",
    "study_load",
    "teacher_student_relationship",
    "future_career_concerns",
    "social_support",
    "peer_pressure",
    "extracurricular_activities",
    "bullying",
)

FREQUENCY = ["Never", "Rarely", "Sometimes", "Often", "Very often", "Always"]
QUALITY = ["Excellent", "Good", "Average", "Poor", "Very poor", "Terrible"]
QUALITY_VALUES = [5, 4, 3, 2, 1, 0]  # higher value = better conditions
SLEEP_VALUES = [5, 4, 3, 2, 1, 0]  # higher value = better sleep


def at_least(step: int, label: str, severity: str) -> dict:
    """Flag the answer when the chosen step index is >= ``step``."""
    return {"min": step, "label": label, "severity": severity}


def at_most(step: int, label: str, severity: str) -> dict:
    """Flag the answer when the chosen step index is <= ``step``."""
    return {"max": step, "label": label, "severity": severity}


def scale(qid, feature, prompt, labels, values, default=2, risk=()):
    return {
        "id": qid,
        "feature": feature,
        "prompt": prompt,
        "kind": "scale",
        "labels": labels,
        "values": values,
        "default": default,
        "risk": list(risk),
    }


def choice(qid, feature, prompt, labels, values, risk=()):
    return {
        "id": qid,
        "feature": feature,
        "prompt": prompt,
        "kind": "choice",
        "labels": labels,
        "values": values,
        "default": None,
        "risk": list(risk),
    }


SECTIONS = [
    {
        "id": "mind",
        "index": "01",
        "title": "Mind & mood",
        "blurb": "Anxiety, self-image, low mood and mental health history.",
        "questions": [
            scale(
                "anxiety",
                "anxiety_level",
                "How often do you feel anxious or worried?",
                FREQUENCY,
                [0, 4, 8, 12, 16, 20],
                risk=[
                    at_least(4, "Very high anxiety", "high"),
                    at_least(3, "Moderate anxiety", "medium"),
                ],
            ),
            scale(
                "self_esteem",
                "self_esteem",
                "How do you feel about yourself overall?",
                ["Very negative", "Mostly negative", "Mixed", "Mostly positive", "Very positive", "Excellent"],
                [3, 9, 15, 21, 26, 30],
                risk=[
                    at_most(1, "Very low self-esteem", "high"),
                    at_most(2, "Low self-esteem", "medium"),
                ],
            ),
            choice(
                "mental_history",
                "mental_health_history",
                "Have you ever been diagnosed with a mental health condition?",
                ["No", "Yes"],
                [0, 1],
            ),
            scale(
                "depression",
                "depression",
                "How often do you feel sad, empty or hopeless?",
                FREQUENCY,
                [0, 5, 10, 15, 20, 25],
                risk=[
                    at_least(4, "High depression signs", "high"),
                    at_least(3, "Persistent low mood", "medium"),
                ],
            ),
        ],
    },
    {
        "id": "body",
        "index": "02",
        "title": "Body & sleep",
        "blurb": "Sleep quality, headaches, breathing and blood pressure.",
        "questions": [
            scale(
                "sleep_quality",
                "sleep_quality",
                "How would you rate your sleep quality?",
                QUALITY,
                SLEEP_VALUES,
                risk=[
                    at_least(3, "Poor sleep", "high"),
                    at_least(2, "Average sleep", "medium"),
                ],
            ),
            scale(
                "headache",
                "headache",
                "How often do you get headaches?",
                FREQUENCY,
                [0, 1, 2, 3, 4, 5],
                default=1,
                risk=[at_least(4, "Frequent headaches", "medium")],
            ),
            choice(
                "blood_pressure",
                "blood_pressure",
                "What is your blood pressure like?",
                ["Normal", "Slightly high", "Very high"],
                [1, 2, 3],
                risk=[at_least(2, "Very high blood pressure", "high")],
            ),
            scale(
                "breathing",
                "breathing_problem",
                "How often do you have breathing difficulties?",
                FREQUENCY,
                [0, 1, 2, 3, 4, 5],
                default=0,
                risk=[at_least(3, "Breathing difficulties", "medium")],
            ),
        ],
    },
    {
        "id": "place",
        "index": "03",
        "title": "Living & study space",
        "blurb": "Noise, living conditions, safety and basic needs.",
        "questions": [
            scale(
                "noise",
                "noise_level",
                "How noisy is your home or study space?",
                FREQUENCY,
                [0, 1, 2, 3, 4, 5],
                risk=[at_least(3, "Noisy study environment", "medium")],
            ),
            scale(
                "living",
                "living_conditions",
                "How are your living conditions overall?",
                QUALITY,
                QUALITY_VALUES,
                risk=[at_least(3, "Poor living conditions", "medium")],
            ),
            scale(
                "safety",
                "safety",
                "How safe do you feel day to day?",
                ["Very safe", "Safe", "Mostly safe", "Uneasy", "Unsafe", "Very unsafe"],
                [5, 4, 3, 2, 1, 0],
                risk=[at_least(3, "Feeling unsafe", "high")],
            ),
            scale(
                "needs",
                "basic_needs",
                "Are your basic needs met (food, shelter, clothing)?",
                ["Fully met", "Mostly met", "Okay", "Stretched", "Often unmet", "Barely met"],
                [5, 4, 3, 2, 1, 0],
                risk=[at_least(3, "Basic needs unmet", "high")],
            ),
        ],
    },
    {
        "id": "study",
        "index": "04",
        "title": "Academic life",
        "blurb": "Performance, workload, teachers and career worries.",
        "questions": [
            scale(
                "academic",
                "academic_performance",
                "How is your academic performance right now?",
                ["Excellent", "Good", "Average", "Below average", "Poor", "Failing"],
                [5, 4, 3, 2, 1, 0],
                risk=[at_least(3, "Academic struggles", "high")],
            ),
            scale(
                "study_load",
                "study_load",
                "How heavy is your current study load?",
                ["Very light", "Light", "Manageable", "Heavy", "Very heavy", "Overwhelming"],
                [0, 1, 2, 3, 4, 5],
                risk=[at_least(4, "Heavy study load", "medium")],
            ),
            scale(
                "teacher_rel",
                "teacher_student_relationship",
                "How is your relationship with your teachers?",
                QUALITY,
                QUALITY_VALUES,
                risk=[at_least(3, "Strained teacher relationships", "medium")],
            ),
            scale(
                "career",
                "future_career_concerns",
                "How worried are you about your future career?",
                FREQUENCY,
                [0, 1, 2, 3, 4, 5],
                risk=[
                    at_least(4, "High career anxiety", "high"),
                    at_least(3, "Career concerns", "medium"),
                ],
            ),
        ],
    },
    {
        "id": "people",
        "index": "05",
        "title": "Social life",
        "blurb": "Support, peer pressure, activities and bullying.",
        "questions": [
            scale(
                "social_support",
                "social_support",
                "How much support do you get from friends and family?",
                ["No support", "Little support", "Some support", "Strong support"],
                [0, 1, 2, 3],
                default=1,
                risk=[at_most(1, "Low social support", "high")],
            ),
            scale(
                "peer_pressure",
                "peer_pressure",
                "How much peer pressure do you feel?",
                FREQUENCY,
                [0, 1, 2, 3, 4, 5],
                risk=[at_least(4, "High peer pressure", "high")],
            ),
            scale(
                "extracurricular",
                "extracurricular_activities",
                "How active are you in extracurricular activities?",
                FREQUENCY,
                [0, 1, 2, 3, 4, 5],
                risk=[],
            ),
            scale(
                "bullying",
                "bullying",
                "How often have you experienced bullying or harassment?",
                FREQUENCY,
                [0, 1, 2, 3, 4, 5],
                default=0,
                risk=[at_least(3, "Bullying or harassment", "high")],
            ),
        ],
    },
]

QUESTIONS = [q for section in SECTIONS for q in section["questions"]]
QUESTION_BY_ID = {q["id"]: q for q in QUESTIONS}
SECTION_BY_ID = {section["id"]: section for section in SECTIONS}

if {q["feature"] for q in QUESTIONS} != set(FEATURE_ORDER):
    raise RuntimeError("Question schema and FEATURE_ORDER have drifted apart.")

BANDS = {
    0: {
        "key": "low",
        "label": "Low stress",
        "summary": (
            "Your answers point to a light stress load right now. Keep protecting the basics — "
            "sleep, support and a steady study rhythm — especially as deadlines stack up."
        ),
    },
    1: {
        "key": "medium",
        "label": "Medium stress",
        "summary": (
            "Your answers point to a moderate stress load. You are managing, but a few areas are "
            "pulling hard. The plan below targets those first."
        ),
    },
    2: {
        "key": "high",
        "label": "High stress",
        "summary": (
            "Your answers point to a heavy stress load. That is not a personal failure, and it rarely "
            "lifts by pushing harder. Start with one or two items from the plan and lean on someone you trust."
        ),
    },
}

PLAN_RULES = [
    {
        "id": "sleep",
        "title": "Protect your sleep window",
        "why": "You rated your sleep as average or worse.",
        "when": lambda a: a["sleep_quality"] >= 2,
        "tips": [
            "Aim for 7–9 hours and keep the same wake time, even on weekends.",
            "Put your phone out of reach 60 minutes before bed.",
            "Keep the room cool, dark and quiet, and wind down without a screen.",
            "If sleep stays poor for a few weeks, mention it to a campus health service.",
        ],
    },
    {
        "id": "anxiety",
        "title": "Turn the worry volume down",
        "why": "You reported feeling anxious often.",
        "when": lambda a: a["anxiety"] >= 3,
        "tips": [
            "Try box breathing for two minutes: in for four, hold for four, out for four.",
            "Write worries down and sort them into “act on” and “not mine to solve”.",
            "Break big tasks into 20-minute pieces so the list stops feeling endless.",
            "Tell one person you trust how things actually feel this week.",
        ],
    },
    {
        "id": "self-esteem",
        "title": "Rebuild confidence with evidence",
        "why": "Your self-image answers sit on the low side.",
        "when": lambda a: a["self_esteem"] <= 2,
        "tips": [
            "Note three small wins at the end of each day — they count.",
            "Limit comparison feeds; other people’s highlights are not evidence.",
            "Practise one skill or hobby weekly where progress is easy to see.",
            "Speak to yourself with the words you would use with a close friend.",
        ],
    },
    {
        "id": "mood",
        "title": "Make room for mood care",
        "why": "You reported low mood fairly often.",
        "when": lambda a: a["depression"] >= 3,
        "tips": [
            "Get 20–30 minutes of daylight and a walk on most days.",
            "Keep meals and a regular sleep pattern; both steady mood more than they seem to.",
            "Stay in contact with one or two people, even briefly.",
            "If the heaviness lasts more than two weeks or gets worse, talk to a counsellor or doctor.",
        ],
    },
    {
        "id": "study",
        "title": "Take the pressure off study",
        "why": "Your workload or performance is under strain.",
        "when": lambda a: a["study_load"] >= 4 or a["academic"] >= 3 or a["teacher_rel"] >= 3,
        "tips": [
            "Plan the week on Sunday, with fixed blocks for the heaviest subjects.",
            "Work in 25-minute blocks with 5-minute breaks, and stop at a set time each night.",
            "Ask teachers where you are losing marks — it is faster than guessing.",
            "Protect sleep before exams; all-nighters cost more than they add.",
        ],
    },
    {
        "id": "career",
        "title": "Make career worry concrete",
        "why": "Career uncertainty is taking up headspace.",
        "when": lambda a: a["career"] >= 3,
        "tips": [
            "Book one appointment with your college careers service.",
            "Pick a single skill to build this term instead of tracking five.",
            "Talk to someone doing the job you are curious about — 20 minutes is enough.",
            "Break the big question into one small research step per week.",
        ],
    },
    {
        "id": "social",
        "title": "Strengthen your support network",
        "why": "Support, peer pressure or bullying is weighing on you.",
        "when": lambda a: a["social_support"] <= 1 or a["peer_pressure"] >= 4 or a["bullying"] >= 3,
        "tips": [
            "Join one club, sport or group this month; repeated small contact builds friends.",
            "If you are being bullied or harassed, report it to a tutor, counsellor or trusted adult — you do not have to handle it alone.",
            "Message one person you trust this week, even just to say hi.",
            "If peer pressure is steering your choices, practise one sentence that says no.",
        ],
    },
    {
        "id": "environment",
        "title": "Make your space work for you",
        "why": "Your surroundings are adding friction.",
        "when": lambda a: (
            a["living"] >= 3 or a["safety"] >= 3 or a["needs"] >= 3 or a["noise"] >= 3
        ),
        "tips": [
            "Ask your college about student support, financial aid or housing help.",
            "Set up one clean, quiet corner for study — even earplugs and a lamp help.",
            "If you feel unsafe where you live, tell someone in authority now.",
            "Use study rooms or white noise if home is noisy.",
        ],
    },
    {
        "id": "body",
        "title": "Check in with your body",
        "why": "Your body is sending signals worth answering.",
        "when": lambda a: a["headache"] >= 4 or a["breathing"] >= 3 or a["blood_pressure"] >= 2,
        "tips": [
            "Drink water regularly and take screen breaks: every 20 minutes, look 20 feet away for 20 seconds.",
            "Walk outside for 10 minutes between study blocks.",
            "Book a doctor’s visit if headaches, breathing trouble or high blood pressure persist.",
        ],
    },
    {
        "id": "steady",
        "title": "Keep the rhythm that is working",
        "why": "None of your answers landed in the elevated range.",
        "when": lambda a: False,
        "tips": [
            "Protect sleep and mealtimes during deadline weeks.",
            "Keep the people and activities that recharge you on the calendar.",
            "Re-run the check if something shifts — a term can change quickly.",
        ],
    },
]

SAMPLES = [
    {
        "id": "thriving",
        "label": "Thriving",
        "hint": "Light load, good sleep, strong support",
        "answers": {
            "anxiety": 1, "self_esteem": 4, "mental_history": 0, "depression": 1,
            "sleep_quality": 1, "headache": 1, "blood_pressure": 0, "breathing": 0,
            "noise": 1, "living": 1, "safety": 0, "needs": 0,
            "academic": 1, "study_load": 2, "teacher_rel": 1, "career": 1,
            "social_support": 3, "peer_pressure": 1, "extracurricular": 4, "bullying": 0,
        },
    },
    {
        "id": "stretched",
        "label": "Stretched thin",
        "hint": "Heavy term, patchy sleep, some pressure",
        "answers": {
            "anxiety": 3, "self_esteem": 2, "mental_history": 0, "depression": 3,
            "sleep_quality": 3, "headache": 3, "blood_pressure": 1, "breathing": 1,
            "noise": 3, "living": 2, "safety": 1, "needs": 1,
            "academic": 2, "study_load": 4, "teacher_rel": 2, "career": 3,
            "social_support": 2, "peer_pressure": 3, "extracurricular": 2, "bullying": 1,
        },
    },
    {
        "id": "overwhelmed",
        "label": "Overwhelmed",
        "hint": "Running on empty across the board",
        "answers": {
            "anxiety": 5, "self_esteem": 0, "mental_history": 1, "depression": 5,
            "sleep_quality": 5, "headache": 5, "blood_pressure": 2, "breathing": 4,
            "noise": 4, "living": 4, "safety": 3, "needs": 3,
            "academic": 4, "study_load": 5, "teacher_rel": 4, "career": 5,
            "social_support": 0, "peer_pressure": 5, "extracurricular": 0, "bullying": 4,
        },
    },
]

with MODEL_PATH.open("rb") as model_file:
    MODEL = pickle.load(model_file)

if list(MODEL.classes_) != [0, 1, 2]:
    raise RuntimeError("Expected the model to expose the classes [0, 1, 2].")

# Static files now live in public/static, but their URL stays /static/...
app = Flask(__name__, static_folder="public/static", static_url_path="/static")


def model_input(answers: dict[str, int]) -> np.ndarray:
    """Map answer step indices onto the numeric scales the model was trained on."""
    by_feature = {
        q["feature"]: q["values"][answers[q["id"]]] for q in QUESTIONS
    }
    return np.array([[by_feature[name] for name in FEATURE_ORDER]], dtype=float)


def find_signals(answers: dict[str, int]) -> list[dict]:
    signals = []
    for question in QUESTIONS:
        step = answers[question["id"]]
        for rule in question["risk"]:
            hit = ("min" not in rule or step >= rule["min"]) and (
                "max" not in rule or step <= rule["max"]
            )
            if hit:
                signals.append({"label": rule["label"], "severity": rule["severity"]})
                break
    return signals


def build_plan(answers: dict[str, int]) -> list[dict]:
    plan = [
        {"id": rule["id"], "title": rule["title"], "why": rule["why"], "tips": rule["tips"]}
        for rule in PLAN_RULES
        if rule["when"](answers)
    ]
    if not plan:
        steady = next(rule for rule in PLAN_RULES if rule["id"] == "steady")
        plan.append(
            {"id": steady["id"], "title": steady["title"], "why": steady["why"], "tips": steady["tips"]}
        )
    return plan


def parse_answers(payload) -> tuple[dict[str, int] | None, str | None]:
    if not isinstance(payload, dict):
        return None, "Send a JSON body like {\"answers\": { ... }}."
    raw = payload.get("answers")
    if not isinstance(raw, dict):
        return None, "The 'answers' field is missing."

    answers: dict[str, int] = {}
    problems: list[str] = []
    for question in QUESTIONS:
        step = raw.get(question["id"])
        if isinstance(step, bool) or not isinstance(step, int):
            problems.append(f"{question['id']} is missing")
        elif not 0 <= step < len(question["labels"]):
            problems.append(f"{question['id']} is out of range")
        else:
            answers[question["id"]] = step

    if problems:
        return None, "Some answers are missing or invalid: " + "; ".join(problems[:5])
    return answers, None


def run_model(features: np.ndarray) -> tuple[int, np.ndarray]:
    """Return the predicted class and class probabilities for one answer row."""
    # The forest was trained on a pandas frame, so it warns about missing column
    # names when handed a plain array in the same order. The order is guaranteed
    # by FEATURE_ORDER, so the warning is noise here.
    with warnings.catch_warnings():
        warnings.filterwarnings(
            "ignore", message="X does not have valid feature names", category=UserWarning
        )
        prediction = int(MODEL.predict(features)[0])
        probabilities = MODEL.predict_proba(features)[0]
    return prediction, probabilities


def client_config() -> dict:
    return {
        "total": len(QUESTIONS),
        "questions": [
            {
                "id": q["id"],
                "kind": q["kind"],
                "labels": q["labels"],
                "default": q["default"],
            }
            for q in QUESTIONS
        ],
        "sections": [
            {
                "id": section["id"],
                "title": section["title"],
                "index": section["index"],
                "questionIds": [q["id"] for q in section["questions"]],
            }
            for section in SECTIONS
        ],
        "samples": SAMPLES,
    }


@app.after_request
def security_headers(response):
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    return response


@app.get("/")
def home():
    return render_template("index.html", sections=SECTIONS, config=client_config())


@app.get("/api/health")
def health():
    return jsonify({"status": "ok", "trees": int(MODEL.n_estimators)})


@app.post("/api/predict")
def predict():
    answers, error = parse_answers(request.get_json(silent=True))
    if error:
        return jsonify({"error": error}), 400

    features = model_input(answers)
    prediction, probabilities = run_model(features)
    band = BANDS[prediction]

    return jsonify(
        {
            "band": band["key"],
            "label": band["label"],
            "summary": band["summary"],
            "confidence": round(float(probabilities[prediction]) * 100, 1),
            "probabilities": {
                "low": round(float(probabilities[0]) * 100, 1),
                "medium": round(float(probabilities[1]) * 100, 1),
                "high": round(float(probabilities[2]) * 100, 1),
            },
            "signals": find_signals(answers),
            "plan": build_plan(answers),
        }
    )


if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=int(os.environ.get("PORT", "5000")),
        debug=os.environ.get("FLASK_DEBUG") == "1",
    )
