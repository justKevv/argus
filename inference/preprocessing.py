from os import PathLike
from typing import BinaryIO, TextIO

import pandas as pd
import numpy as np

type CSVSource = str | PathLike[str] | BinaryIO | TextIO

TIME_COLS = [
    "Flow Duration",
    "Flow IAT Mean", "Flow IAT Std", "Flow IAT Max", "Flow IAT Min",
    "Fwd IAT Tot", "Fwd IAT Mean", "Fwd IAT Std", "Fwd IAT Max", "Fwd IAT Min",
    "Bwd IAT Tot", "Bwd IAT Mean", "Bwd IAT Std", "Bwd IAT Max", "Bwd IAT Min",
    "Active Mean", "Active Std", "Active Max", "Active Min",
    "Idle Mean", "Idle Std", "Idle Max", "Idle Min",
]

def load_csv(csv: CSVSource) -> pd.DataFrame:
    return pd.read_csv(csv, low_memory=False)

def clean_flows(df: pd.DataFrame, checkpoint: dict) -> pd.DataFrame:
    df = df.copy()

    # Remove whitespace from column names
    df.columns = df.columns.str.strip()

    # Remove embedded CSV headers
    df = df[df["Timestamp"].astype(str).str.strip() != "Timestamp"].copy()

    # Convert timestamp
    df["Timestamp"] = pd.to_datetime(
        df["Timestamp"],
        format="%d/%m/%Y %H:%M:%S",
        errors="coerce",
    )

    # Get numerical features before protocol encoding
    numeric_cols = [
        col for col in checkpoint["feature_columns"]
        if not col.startswith("Protocol_")
    ]

    # Convert numerical features
    for col in numeric_cols:
        df[col] = pd.to_numeric(
            df[col], errors="coerce"
        ).astype(np.float32)

    df["Protocol"] = pd.to_numeric(
        df["Protocol"], errors="coerce"
    )

    # Remove missing and infinite values
    df = df.replace([np.inf, -np.inf], np.nan)
    df = df.dropna(
        subset=numeric_cols + ["Protocol", "Timestamp"]
    ).copy()

    # Keep supported protocols
    df = df[df["Protocol"].isin(checkpoint["protocol_columns"])].copy()
    df["Protocol"] = df["Protocol"].astype(np.int8)

    # Remove negative time values
    df = df[~df[TIME_COLS].lt(0).any(axis=1)]

    # Sort chronologically
    df = df.sort_values(
        "Timestamp", kind="stable"
    ).reset_index(drop=True)

    return df

def encode_protocol(df: pd.DataFrame, checkpoint: dict) -> pd.DataFrame:
    df = df.copy()

    protocol = df.pop("Protocol")

    for value, column in checkpoint["protocol_columns"].items():
        df[column] = protocol.eq(value).astype(np.float32)

    return df

def create_windows(
    df: pd.DataFrame,
    checkpoint: dict
) -> tuple[np.ndarray, np.ndarray]:

    size = checkpoint["window_size"]
    stride = checkpoint["stride"]
    limit = checkpoint["max_window_span_seconds"]

    timestamps = df["Timestamp"].to_numpy()

    # Find window boundaries
    starts = np.arange(0, len(df) - size + 1, stride)
    ends = starts + size - 1

    # Calculate window duration in seconds
    spans = (
        timestamps[ends] - timestamps[starts]
    ) / np.timedelta64(1, "s")

    # Keep valid windows
    valid = (spans >= 0) & (spans <= limit)

    # Generate row indices for each valid window
    indices = starts[valid, None] + np.arange(size)

    # Select features in training order
    features = df[checkpoint["feature_columns"]].to_numpy(
        dtype=np.float32
    )

    return features[indices], ends[valid]

def standardize_features(
    X: np.ndarray,
    checkpoint: dict
) -> np.ndarray:

    indices = checkpoint["scale_indices"]

    # Skip standardization for decision trees
    if not indices:
        return X

    X = X.copy()

    mean = np.asarray(
        checkpoint["scaler_mean"], dtype=X.dtype
    )

    scale = np.asarray(
        checkpoint["scaler_scale"], dtype=X.dtype
    )

    X[..., indices] -= mean
    X[..., indices] /= scale

    return X

def preprocess(
    csv: CSVSource | pd.DataFrame,
    checkpoint: dict
) -> tuple[np.ndarray, pd.DataFrame]:

    # Load and clean traffic data
    df = csv if isinstance(csv, pd.DataFrame) else load_csv(csv)
    df = clean_flows(df, checkpoint)

    # One-hot encode protocol
    encoded = encode_protocol(df, checkpoint)

    # Create valid windows
    windows, endpoints = create_windows(encoded, checkpoint)

    if len(endpoints) == 0:
        raise ValueError("No valid windows found in this capture.")

    # Select input format based on model
    if checkpoint["input_kind"] == "flow_window":
        X = windows

    elif checkpoint["input_kind"] == "final_flow":
        X = windows[:, -1, :]

    else:
        raise ValueError("Unknown model input type.")

    # Apply training scaler
    X = standardize_features(X, checkpoint)

    # Preserve original endpoint information
    metadata = df.iloc[endpoints].reset_index(drop=True)

    return X, metadata

if __name__ == "__main__":
    from models import load_cnn_lstm, load_sklearn_model

    csv = "../data/ids2018/Wednesday-28-02-2018_TrafficForML_CICFlowMeter.csv"

    _, checkpoint = load_cnn_lstm("full")

    X, metadata = preprocess(csv, checkpoint)

    print("Input shape:", X.shape)
    print("Input dtype:", X.dtype)
    print("Metadata shape:", metadata.shape)
    print("Contains NaN:", np.isnan(X).any())
    print("Contains infinity:", np.isinf(X).any())

    print(metadata[["Timestamp", "Protocol"]].head())
