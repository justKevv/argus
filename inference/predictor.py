import numpy as np
import pandas as pd
import torch

from models import load_cnn_lstm, load_sklearn_model
from preprocessing import CSVSource, preprocess

from functools import lru_cache

LABEL_MAP = {
    "SSH-Bruteforce": "Brute Force",
    "FTP-BruteForce": "Brute Force",

    "DoS attacks-Slowloris": "DoS-Slow",
    "DoS attacks-SlowHTTPTest": "DoS-Slow",

    "Brute Force -Web": "Web Attack",
    "Brute Force -XSS": "Web Attack",
    "SQL Injection": "Web Attack",

    "DDoS attacks-LOIC-HTTP": "DDoS-LOIC-HTTP",
    "DDOS attack-HOIC": "DDoS-HOIC",
    "DDOS attack-LOIC-UDP": "DDoS-LOIC-UDP",

    "DoS attacks-Hulk": "DoS-Hulk",
    "DoS attacks-GoldenEye": "DoS-GoldenEye",

    "Infilteration": "Infiltration",
}

@torch.inference_mode()
def predict_cnn_lstm(
    model: torch.nn.Module,
    X: np.ndarray,
    batch_size: int = 256
) -> np.ndarray:

    model.eval()

    predictions = []

    for start in range(0, len(X), batch_size):
        batch = torch.from_numpy(X[start:start + batch_size])

        logits = model(batch)

        predicted = logits.argmax(dim=1)

        predictions.append(predicted.numpy())

    return np.concatenate(predictions)


def predict_sklearn(
    model,
    X: np.ndarray,
    batch_size: int = 8192
) -> np.ndarray:

    predictions = []

    for start in range(0, len(X), batch_size):
        batch = X[start:start + batch_size]

        predicted = model.predict(batch)

        predictions.append(predicted)

    return np.concatenate(predictions)


def decode_predictions(
    predictions: np.ndarray,
    checkpoint: dict
) -> np.ndarray:

    labels = np.asarray(checkpoint["class_labels"])

    return labels[predictions]

@lru_cache(maxsize=6)
def get_model(model_name: str, scenario: str):
    if model_name == "cnn_lstm":
        return load_cnn_lstm(scenario)

    return load_sklearn_model(model_name, scenario)
    
def predict(
    csv: CSVSource | pd.DataFrame,
    model_name: str = "cnn_lstm",
    scenario: str = "full"
) -> pd.DataFrame:

    # Load selected model
    model, checkpoint = get_model(model_name, scenario)

    # Preprocess traffic
    X, metadata = preprocess(csv, checkpoint)

    # Run inference
    if model_name == "cnn_lstm":
        predictions = predict_cnn_lstm(model, X)
    else:
        predictions = predict_sklearn(model, X)

    # Decode predictions
    decoded = decode_predictions(predictions, checkpoint)

    # Build results
    results = pd.DataFrame({
        "Timestamp": metadata["Timestamp"],
        "Protocol": metadata["Protocol"],
        "Prediction": decoded,
        "Is_Attack": predictions != checkpoint["benign_label_id"],
    })

    # Preserve ground truth when available
    if "Label" in metadata.columns:
        results["Actual_Label"] = (
            metadata["Label"]
            .astype("string")
            .str.strip()
            .replace(LABEL_MAP)
        )
        
    return results

if __name__ == "__main__":
    csv = "../data/ids2018/Wednesday-28-02-2018_TrafficForML_CICFlowMeter.csv"

    results = predict(csv, "cnn_lstm", "full")

    print(results.head(10))

    print("\nPrediction counts:")
    print(results["Prediction"].value_counts())

    print("\nTotal windows:", len(results))
    print("Normal:", (~results["Is_Attack"]).sum())
    print("Abnormal:", results["Is_Attack"].sum())

    if "Actual_Label" in results.columns:
        print("\nActual vs predicted:")
        print(pd.crosstab(
            results["Actual_Label"],
            results["Prediction"]
        ).to_string())
