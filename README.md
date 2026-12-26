# MindCheck — Student Stress & Burnout Predictor

A single-page web app that turns 20 quick questions about student life into a clear stress reading: a stress band (Low / Medium / High), the model's probabilities, the answers that stand out, and a short action plan.

The prediction is served by a tuned **random forest** (200 decision trees, 90.9% hold-out accuracy) trained on 1,100 student records. This project rebuilds an earlier Streamlit prototype as a Flask app with a fully custom, responsive front end and sliders for every numeric scale.

| Home | Result |
| --- | --- |
| ![MindCheck home page](docs/preview-home.png) | ![MindCheck result reading](docs/preview-result.png) |

## Features

- **20-question check-in** across five areas — mind and mood, body and sleep, living space, academic life, and social life.
- **Sliders for every numeric scale.** Each slider has labelled steps, a live value chip above the track, and clickable tick marks. The two categorical questions (mental health history, blood pressure) use segmented pills instead.
- **Live progress.** Per-section counters, an overall progress bar, and a button that unlocks only when all 20 answers are set. A sticky bottom action bar keeps progress and the submit button reachable on mobile.
- **Result reading.** Stress band, model confidence, an animated probability-breakdown bar chart of the three bands, the signals that shaped the reading, and a personalised action plan built from the flagged areas.
- **Dark mode.** A header toggle switches between the light "mist paper" palette and a deep-pine dark palette, remembers the choice in `localStorage`, and otherwise follows the system preference.
- **Optional name badge.** Enter a name to get a deterministic mascot persona on the reading (an emoji pair plus a title like *Iron Knight* or *Cigar Skull*). The name is hashed in the browser and never sent to the server.
- **Cursor-reactive hero.** The hero background is a canvas dot field that bends away from the pointer, and the example result card tilts with it. Both respect reduced-motion and touch devices.
- **Floating action plan.** Plan cards bob gently, lift on hover, and get an icon per life area.
- **Sample profiles.** "Thriving", "Stretched thin" and "Overwhelmed" fill the whole form and run the model instantly — handy for demos.
- **Copy summary** to share or save the reading as plain text, including the persona when a name is set.
- **Shareable result links.** "Copy share link" copies a URL that carries the answers (and the optional name) in the URL hash — `#r=<20 digits>&n=<name>`. Opening it re-runs the model and shows the reading under a "Shared reading" banner with a "Take the check" shortcut. Because the hash never leaves the browser, the server only ever sees the same single `POST /api/predict` request. Malformed or out-of-range codes are ignored. Reloading a link that matches a saved check-in keeps it as your own reading.
- **Local check-in history.** Every reading you run is saved to this browser's `localStorage` (the 12 most recent), listed under "Your check-in history" with its band, time, confidence and a mini probability bar. Click an entry to reopen it, or "Clear history" (two clicks) to wipe it. Shared links you open are not added to your history.
- **Responsive and accessible.** Mobile-first layout, keyboard-operable sliders and pills, visible focus states, ARIA live progress, reduced-motion support, and semantic HTML.
- **No accounts, no server-side storage.** Answers are validated on the server, scored in one request, and never written to disk or a database. Check-in history lives only in the browser.

## Tech stack

| Layer | Tools |
| --- | --- |
| Backend | Python 3.11+, Flask, scikit-learn 1.8.0, NumPy |
| Front end | Server-rendered Jinja template, vanilla CSS, vanilla JavaScript (no build step) |
| Model | `RandomForestClassifier` trained with scikit-learn, stored as `model/stress_predictor_model.pkl` |

## Project structure

```text
.
├── app.py                      # Flask app: page, schema, /api/predict, signals & plan logic
├── train_model.py              # Retrains the random forest from data/ and saves the pickle
├── requirements.txt
├── Procfile                    # gunicorn start command for Python hosts
├── templates/
│   └── index.html              # Single-page UI rendered from the question schema
├── static/
│   ├── css/style.css
│   └── js/app.js
├── model/
│   ├── stress_predictor_model.pkl   # Tuned random forest (used at runtime)
│   └── scaler.pkl                   # Standard scaler from the notebook (not used at inference)
├── data/
│   └── StressLevelDataset.csv       # 1,100 records, 20 features + stress_level
├── notebook/
│   └── student_burnout_predictor.ipynb   # EDA, model comparison and tuning
├── docs/                       # README screenshots
└── tests/
    └── test_api.py             # Endpoint and model-mapping checks (optional, uses unittest)
```

## Run locally

Requires **Python 3.11 or newer** (tested on 3.13).

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

Open <http://localhost:5000>. `PORT` and `FLASK_DEBUG=1` are respected if you want a different port or auto-reload.

Run the checks with:

```bash
python -m unittest discover -s tests -v
```

## How the reading is produced

1. **Answer the check-in.** Each slider position maps to the numeric value the model was trained on (see the table below).
2. **The forest votes.** The 20 values are passed to 200 decision trees. Each tree votes Low, Medium or High; the average of the leaf class distributions gives the three probabilities shown in the result. The predicted band is the class with the highest probability, and its probability is shown as the model confidence.
3. **Signals and plan.** Separate rule-based logic flags answers sitting in an elevated range (for example "Poor sleep" or "Heavy study load") and assembles an action plan for the flagged areas. These rules describe the answer pattern — they do not change the model's prediction.

### How the 20 answers map to the model

Higher model values always mean *more* of the label: for frequency scales that means more frequent, and for quality scales the slider is reversed so "Excellent" maps to the top of the scale.

| # | Question | Model feature | Mapping |
| --- | --- | --- | --- |
| 1 | How often do you feel anxious or worried? | `anxiety_level` | Never 0, Rarely 4, Sometimes 8, Often 12, Very often 16, Always 20 |
| 2 | How do you feel about yourself overall? | `self_esteem` | Very negative 3, Mostly negative 9, Mixed 15, Mostly positive 21, Very positive 26, Excellent 30 |
| 3 | Have you ever been diagnosed with a mental health condition? | `mental_health_history` | No 0, Yes 1 |
| 4 | How often do you feel sad, empty or hopeless? | `depression` | Never 0, Rarely 5, Sometimes 10, Often 15, Very often 20, Always 25 |
| 5 | How would you rate your sleep quality? | `sleep_quality` | Excellent 5, Good 4, Average 3, Poor 2, Very poor 1, Terrible 0 |
| 6 | How often do you get headaches? | `headache` | Never 0 … Always 5 |
| 7 | What is your blood pressure like? | `blood_pressure` | Normal 1, Slightly high 2, Very high 3 |
| 8 | How often do you have breathing difficulties? | `breathing_problem` | Never 0 … Always 5 |
| 9 | How noisy is your home or study space? | `noise_level` | Never 0 … Always 5 |
| 10 | How are your living conditions overall? | `living_conditions` | Excellent 5, Good 4, Average 3, Poor 2, Very poor 1, Terrible 0 |
| 11 | How safe do you feel day to day? | `safety` | Very safe 5, Safe 4, Mostly safe 3, Uneasy 2, Unsafe 1, Very unsafe 0 |
| 12 | Are your basic needs met (food, shelter, clothing)? | `basic_needs` | Fully met 5, Mostly met 4, Okay 3, Stretched 2, Often unmet 1, Barely met 0 |
| 13 | How is your academic performance right now? | `academic_performance` | Excellent 5, Good 4, Average 3, Below average 2, Poor 1, Failing 0 |
| 14 | How heavy is your current study load? | `study_load` | Very light 0, Light 1, Manageable 2, Heavy 3, Very heavy 4, Overwhelming 5 |
| 15 | How is your relationship with your teachers? | `teacher_student_relationship` | Excellent 5, Good 4, Average 3, Poor 2, Very poor 1, Terrible 0 |
| 16 | How worried are you about your future career? | `future_career_concerns` | Never 0 … Always 5 |
| 17 | How much support do you get from friends and family? | `social_support` | No support 0, Little support 1, Some support 2, Strong support 3 |
| 18 | How much peer pressure do you feel? | `peer_pressure` | Never 0 … Always 5 |
| 19 | How active are you in extracurricular activities? | `extracurricular_activities` | Never 0 … Always 5 |
| 20 | How often have you experienced bullying or harassment? | `bullying` | Never 0 … Always 5 |

The question schema lives in `app.py`, so the form, server-side validation, signal rules and model mapping all share a single source of truth.

## API

### `POST /api/predict`

Request body — `answers` maps every question id to the chosen slider step or option index:

```json
{
  "answers": {
    "anxiety": 3, "self_esteem": 2, "mental_history": 0, "depression": 3,
    "sleep_quality": 3, "headache": 3, "blood_pressure": 1, "breathing": 1,
    "noise": 3, "living": 2, "safety": 1, "needs": 1,
    "academic": 2, "study_load": 4, "teacher_rel": 2, "career": 3,
    "social_support": 2, "peer_pressure": 3, "extracurricular": 2, "bullying": 1
  }
}
```

Response (abridged):

```json
{
  "band": "medium",
  "label": "Medium stress",
  "summary": "Your answers point to a moderate stress load. You are managing, but a few areas are pulling hard. The plan below targets those first.",
  "confidence": 49.7,
  "probabilities": { "low": 21.6, "medium": 49.7, "high": 28.7 },
  "signals": [
    { "label": "Moderate anxiety", "severity": "medium" },
    { "label": "Poor sleep", "severity": "high" }
  ],
  "plan": [
    {
      "id": "sleep",
      "title": "Protect your sleep window",
      "why": "You rated your sleep as average or worse.",
      "tips": ["Aim for 7–9 hours and keep the same wake time, even on weekends."]
    }
  ]
}
```

Invalid or incomplete payloads return `400` with a short explanation. Every question id must be an integer inside its step range; nothing is trusted from the client beyond those step indices.

### `GET /api/health`

```json
{ "status": "ok", "trees": 200 }
```

## Model details

- **Data:** `data/StressLevelDataset.csv` — 1,100 records, 20 features and a balanced three-class target (373 low / 358 medium / 369 high).
- **Model:** `RandomForestClassifier` with the parameters chosen by `GridSearchCV` in the notebook: `n_estimators=200`, `max_depth=None`, `min_samples_split=5`, `min_samples_leaf=2`, `random_state=42`.
- **Evaluation:** 80/20 stratified split (`random_state=42`). Test accuracy **90.9%** on 220 held-out students (precision/recall 0.88–0.94 per class); best cross-validated accuracy during tuning **88.2%**.
- **Baselines from the notebook:** logistic regression 88.2% (on scaled features), decision tree 85.5%, untuned random forest 89.1%.
- **No scaling at inference:** the forest was fitted on raw feature values. `model/scaler.pkl` is kept only because the notebook also saved it for the logistic-regression baseline.
- **Pickle compatibility:** the model was saved with scikit-learn **1.8.0**, so `requirements.txt` pins that version. If you upgrade scikit-learn, retrain with `train_model.py`.

### Retraining

```bash
python train_model.py
```

This reloads the CSV, reproduces the tuned forest, prints the hold-out report, and overwrites `model/stress_predictor_model.pkl` and `model/scaler.pkl`. The script reproduces the shipped model exactly (identical probabilities on all 1,100 rows).

## Deploying

The app is a standard Flask WSGI app and includes a `Procfile`:

```bash
gunicorn app:app --bind 0.0.0.0:$PORT
```

Any Python host works (Render, Railway, PythonAnywhere, a small VM). Two notes:

- Start command: `gunicorn app:app --bind 0.0.0.0:$PORT`.
- Include `model/` in the deploy — the app loads the pickle at startup.

## Accessibility and privacy notes

- Sliders and choice pills are real form controls with labels, `aria-valuetext` announcements and visible focus rings; ticks are optional pointer shortcuts for the same slider values.
- Result updates move focus to the result heading and the spectrum carries a text description of the probabilities.
- The progress region is an ARIA live region; the submit button stays disabled (and explained) until every question has an answer.
- `prefers-reduced-motion` disables entrance animations and smooth scrolling.
- No cookies, analytics or storage: the JSON answers are used for one prediction and discarded.

## Background

I originally built this as a Streamlit app with dropdown menus (`stress_predictor_app_1.py`). This version keeps the same model and questionnaire but replaces the dropdowns with sliders, rebuilds the UI as a responsive single-page site, and moves the signals, action plan and validation into a small Flask API.

## Disclaimer

MindCheck is a self-reflection tool built for a student ML project. It is **not** a medical device or diagnosis. If you are struggling or in crisis, contact your campus counsellor, a local crisis line, or someone you trust.
