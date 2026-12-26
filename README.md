# 🧠 MindCheck v2 — Student Stress & Burnout Predictor

<p align="center">
  <strong>An AI-powered platform for understanding student stress patterns and identifying potential burnout risks.</strong>
</p>

<p align="center">
  <a href="https://mindcheck-v2.onrender.com">🚀 Live Demo</a> •
  <a href="https://github.com/shanke3120-code/MindCheck-v2">📂 GitHub Repository</a>
</p>

---

## 🌐 Live Application

**Try MindCheck v2:** https://mindcheck-v2.onrender.com

MindCheck is a responsive web application that uses Machine Learning to analyze student lifestyle, academic pressure, mental well-being, and social factors to estimate their stress level.

It transforms a simple 20-question check-in into an understandable result with stress classification, probability scores, important contributing factors, and personalized suggestions.

> Note: The application is hosted on Render's free tier. The first request after inactivity may take some time to load.

## 📸 Application Preview

### Homepage
![MindCheck Homepage](docs/preview-home.png)

### Prediction Results
![MindCheck Results](docs/preview-result.png)

## ✨ Key Features

- **20-question assessment:** Evaluates five major areas of student life: mental well-being, physical health, living environment, academics, and social life.
- **ML-powered prediction:** Classifies student stress into Low, Medium, or High categories.
- **Probability visualization:** Displays the model's predicted probabilities for all three categories.
- **Personalized insights:** Highlights important factors contributing to the predicted stress level.
- **Actionable recommendations:** Generates suggestions based on identified areas of concern.
- **Interactive UI:** Modern, responsive interface with sliders, progress tracking, and smooth interactions.
- **Dark Mode:** Supports light and dark themes.
- **Sample Profiles:** Quickly test the application using predefined student profiles.
- **Check-in History:** Saves recent assessments locally in the browser.
- **Shareable Results:** Allows users to share a result through a generated link.
- **Privacy-conscious:** No user accounts or server-side storage of assessment responses.

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Programming Language | Python |
| Backend | Flask |
| Frontend | HTML, CSS, JavaScript |
| Machine Learning | Scikit-learn |
| Data Processing | NumPy, Pandas |
| ML Algorithm | Random Forest Classifier |
| Model Storage | Pickle |
| Deployment | Render |
| Version Control | Git & GitHub |

## 🤖 Machine Learning Model

MindCheck uses a **Random Forest Classifier** trained on a student stress dataset.

### Dataset Information

- 1,100 student records
- 20 input features
- 3 target classes: Low, Medium, and High
- Balanced class distribution

### Model Configuration

| Parameter | Value |
|---|---|
| Algorithm | Random Forest Classifier |
| Number of Trees | 200 |
| Max Depth | None |
| Min Samples Split | 5 |
| Min Samples Leaf | 2 |
| Random State | 42 |

### Model Performance

**90.9% accuracy** on the held-out test dataset using an 80:20 stratified train-test split.

The model was tuned using GridSearchCV.

*Note: This is an experimental ML result on the project's dataset and does not represent guaranteed real-world prediction accuracy.*

## ⚙️ How It Works

1. **User Assessment:** Students answer 20 questions covering different aspects of their lives.
2. **Data Processing:** Answers are validated and mapped to the numerical features expected by the trained model.
3. **ML Prediction:** The Random Forest Classifier predicts the most likely stress category.
4. **Result Analysis:** The application displays the predicted category and probability distribution.
5. **Personalized Insights:** Rule-based logic identifies important contributing factors and generates actionable suggestions.

## 📁 Project Structure

```text
MindCheck-v2/
│
├── app.py
├── train_model.py
├── requirements.txt
├── Procfile
├── README.md
│
├── data/
│   └── StressLevelDataset.csv
│
├── model/
│   ├── stress_predictor_model.pkl
│   └── scaler.pkl
│
├── notebook/
│   └── student_burnout_predictor.ipynb
│
├── static/
│   ├── css/
│   │   └── style.css
│   └── js/
│       └── app.js
│
├── templates/
│   └── index.html
│
├── docs/
│   ├── preview-home.png
│   └── preview-result.png
│
└── tests/
    └── test_api.py
```

## 🚀 Run Locally

### 1. Clone the repository

```bash
git clone https://github.com/shanke3120-code/MindCheck-v2.git
```

```bash
cd MindCheck-v2
```

### 2. Create a virtual environment

```bash
python -m venv .venv
```

### 3. Activate the environment

**Windows (PowerShell):**

```powershell
.venv\Scripts\Activate.ps1
```

**Linux / macOS:**

```bash
source .venv/bin/activate
```

### 4. Install dependencies

```bash
python -m pip install -r requirements.txt
```

### 5. Run the application

```bash
python app.py
```

Open your browser and visit:

```text
http://127.0.0.1:5000
```

## 🧪 Run Tests

The project includes automated tests for API validation, model input mapping, and sample prediction profiles.

Run the tests using:

```bash
python -m unittest discover -s tests -v
```

## 🔌 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Loads the main application |
| POST | `/api/predict` | Generates a stress prediction |
| GET | `/api/health` | Checks API and model availability |

## ☁️ Deployment

MindCheck v2 is deployed using **Render** and connected to the GitHub repository for automatic deployments.

- Hosting: Render
- Runtime: Python 3
- Application Server: Gunicorn
- Build Command: `pip install -r requirements.txt`
- Start Command: `gunicorn app:app`

Live URL: https://mindcheck-v2.onrender.com

## 🔒 Disclaimer

MindCheck is an educational Machine Learning project intended for student self-reflection and awareness.

It is not a medical device and does not provide clinical diagnoses or replace professional mental health assessment.

The predictions should be interpreted as experimental indicators, not definitive conclusions about a student's mental health.

## 🎯 Project Objective

The objective of MindCheck is to demonstrate how Machine Learning, data analysis, and modern web development can be combined to create an interactive tool for student stress awareness.

The project brings together data preprocessing, model training, prediction APIs, frontend development, testing, and cloud deployment in one end-to-end application.

---

<p align="center">
  <strong>Built with ❤️ using Python, Machine Learning, and Flask.</strong>
</p>
