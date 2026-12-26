"""Retrain the MindCheck random forest from data/StressLevelDataset.csv.

Reproduces the model in model/stress_predictor_model.pkl: the hyperparameters
below are the ones GridSearchCV picked in notebook/student_burnout_predictor.ipynb
(n_estimators=200, min_samples_split=5, min_samples_leaf=2, max_depth=None).

Usage:
    python train_model.py                 # writes model/stress_predictor_model.pkl
    python train_model.py --output other.pkl
"""

from __future__ import annotations

import argparse
import csv
import pickle
from pathlib import Path

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "data" / "StressLevelDataset.csv"
DEFAULT_OUTPUT = BASE_DIR / "model" / "stress_predictor_model.pkl"

RANDOM_STATE = 42
BEST_PARAMS = {
    "n_estimators": 200,
    "max_depth": None,
    "min_samples_split": 5,
    "min_samples_leaf": 2,
}


def load_dataset(path: Path) -> tuple[np.ndarray, np.ndarray]:
    with path.open(newline="") as csv_file:
        rows = list(csv.DictReader(csv_file))
    feature_names = [name for name in rows[0] if name != "stress_level"]
    features = np.array(
        [[float(row[name]) for name in feature_names] for row in rows], dtype=float
    )
    target = np.array([int(row["stress_level"]) for row in rows], dtype=int)
    return features, target


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()

    features, target = load_dataset(DATA_PATH)
    x_train, x_test, y_train, y_test = train_test_split(
        features, target, test_size=0.2, random_state=RANDOM_STATE, stratify=target
    )

    model = RandomForestClassifier(random_state=RANDOM_STATE, **BEST_PARAMS)
    model.fit(x_train, y_train)

    predictions = model.predict(x_test)
    print(f"Hold-out accuracy: {accuracy_score(y_test, predictions):.3f} ({len(y_test)} students)")
    print(classification_report(y_test, predictions, target_names=["Low", "Medium", "High"]))

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("wb") as model_file:
        pickle.dump(model, model_file)

    # The notebook also kept a scaler for its logistic-regression baseline.
    # The forest itself is trained on raw feature values, so it is not used at inference.
    scaler = StandardScaler().fit(x_train)
    with (args.output.parent / "scaler.pkl").open("wb") as scaler_file:
        pickle.dump(scaler, scaler_file)

    print(f"Saved model to {args.output}")


if __name__ == "__main__":
    main()
