from pathlib import Path

import torch
from torch import nn

torch.backends.mkldnn.enabled = False

ARTIFACTS_DIR = Path(__file__).resolve().parents[1] / "artifacts"

class CNNLSTM(nn.Module):
    def __init__(self, n_features, n_classes):
        super().__init__()

        self.conv = nn.Conv1d(
            in_channels=n_features,
            out_channels=64,
            kernel_size=3,
            padding=1,
        )

        self.pool = nn.MaxPool1d(kernel_size=2)

        self.lstm = nn.LSTM(
            input_size=64,
            hidden_size=64,
            batch_first=True,
        )

        self.classifier = nn.Sequential(
            nn.Linear(64, 32),
            nn.ReLU(),
            nn.Dropout(0.2),
            nn.Linear(32, n_classes),
        )

    def forward(self, x):
        x = x.transpose(1, 2)
        x = torch.relu(self.conv(x))
        x = self.pool(x)
        x = x.transpose(1, 2)
        x, _ = self.lstm(x)

        return self.classifier(x[:, -1, :])

def load_cnn_lstm(scenario: str = "full"):
    if scenario not in ("full", "capped"):
        raise ValueError("Scenario must be 'full' or 'capped'")

    model_path = ARTIFACTS_DIR / f"cnn_lstm_{scenario}.pt"

    checkpoint = torch.load(
        model_path,
        map_location="cpu",
        weights_only=True,
    )

    model = CNNLSTM(**checkpoint["model_kwargs"])

    model.load_state_dict(checkpoint["state_dict"])

    model.eval()

    return model, checkpoint

if __name__ == "__main__":
    model, checkpoint = load_cnn_lstm("full")

    print(model)

    print("Scenario:", checkpoint["scenario"])
    print("Features:", len(checkpoint["feature_columns"]))
    print("Classes:", checkpoint["class_labels"])
    print("Window size:", checkpoint["window_size"])

    # Create a dummy input for testing
    x = torch.zeros(
        1,
        checkpoint["window_size"],
        len(checkpoint["feature_columns"]),
    )

    with torch.inference_mode():
        output = model(x)

    print("Input shape:", x.shape)
    print("Output shape:", output.shape)