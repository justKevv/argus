from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI, HTTPException, UploadFile

from predictor import get_model, predict

import pandas as pd
from pydantic import BaseModel

NAMES = ("cnn_lstm", "linear_svm", "decision_tree")
SCENARIOS = ("full", "capped")

class ReplayWindow(BaseModel):
    flows: list[dict[str, str | int | float | None]]

@asynccontextmanager
async def lifespan(app: FastAPI):
    for name in NAMES:
        for scenario in SCENARIOS:
            get_model(name, scenario)

    yield

    get_model.cache_clear()

app = FastAPI(
    title="Argus Inference",
    lifespan=lifespan
)

@app.get("/health")
def health():
    return {
        "status": "ok",
        "loaded": get_model.cache_info().currsize
    }

@app.get("/models")
def models():
    return {
        "models": NAMES,
        "scenarios": SCENARIOS
    }

@app.post("/predict")
def analyze(
    file: UploadFile,
    model_name: Literal[
        "cnn_lstm",
        "linear_svm",
        "decision_tree"
    ] = "cnn_lstm",
    scenario: Literal["full", "capped"] = "full",
):
    try:
        results = predict(
            file.file,
            model_name,
            scenario
        )

    except (KeyError, ValueError) as exc:
        raise HTTPException(
            status_code=422,
            detail="Check CSV columns and valid flow windows."
        ) from exc

    attacks = int(results["Is_Attack"].sum())

    return {
        "model": model_name,
        "scenario": scenario,
        "windows": len(results),
        "normal": len(results) - attacks,
        "abnormal": attacks,
        "counts": results["Prediction"].value_counts().to_dict(),
    }

@app.post("/predict/window")
def predict_window(
    payload: ReplayWindow,
    model_name: Literal["cnn_lstm", "linear_svm", "decision_tree"] = "cnn_lstm",
    scenario: Literal["full", "capped"] = "full",
):
    _, checkpoint = get_model(model_name, scenario)
    size = checkpoint["window_size"]

    if len(payload.flows) != size:
        raise HTTPException(422, f"Expected exactly {size} flows.")

    try:
        results = predict(pd.DataFrame(payload.flows), model_name, scenario)
    except (KeyError, ValueError) as exc:
        raise HTTPException(
            422, "Check the flow fields and the 60-second window limit."
        ) from exc

    row = results.iloc[0]
    return {
        "timestamp": row["Timestamp"].isoformat(),
        "prediction": row["Prediction"],
        "is_attack": bool(row["Is_Attack"]),
    }