import numpy as np
import pandas as pd
import torch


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


def predict():
    ...

if __name__ == "__main__":
    from models import load_cnn_lstm
    from preprocessing import preprocess

    csv = "../data/ids2018/Wednesday-28-02-2018_TrafficForML_CICFlowMeter.csv"

    model, checkpoint = load_cnn_lstm("full")

    X, metadata = preprocess(csv, checkpoint)

    predictions = predict_cnn_lstm(model, X)

    print("Input shape:", X.shape)
    print("Prediction shape:", predictions.shape)
    print("First 20 predictions:", predictions[:20])
    print("Unique predictions:", np.unique(predictions))