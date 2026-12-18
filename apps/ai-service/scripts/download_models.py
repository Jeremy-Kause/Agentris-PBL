"""Pasang artefak model Agentris yang cocok dengan versi kode ini."""

import hashlib
import shutil
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import urlopen

RELEASE_URL = "https://github.com/alventendrawan123/agentris/releases/download/ai-models-v1"
MODELS_DIR = Path(__file__).resolve().parents[1] / "models"
SHA256 = {
    "intent_model.joblib": "360e9d07c5e908894d4a8e2f9fe56dbbcab5d73feecd0b2a6398cd9ed4b8303a",
    "sentiment_model.joblib": "0422d7ddaf5cff610021eb8b7857140e70e0b67d1f7ca250d90f7bace8dd6362",
    "forecast_model.joblib": "82f7da8afb7acf0f9826a20188900152ada8278afe4522c657546fa8e48bb031",
}


def checksum(path: Path) -> str:
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def install_models(directory: Path = MODELS_DIR) -> None:
    directory.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=directory) as staging:
        pending = []
        for name, expected in SHA256.items():
            target = directory / name
            if target.is_file() and checksum(target) == expected:
                print(f"{name} sudah terverifikasi")
                continue

            download = Path(staging) / name
            print(f"Mengunduh {name}", flush=True)
            with urlopen(f"{RELEASE_URL}/{name}", timeout=60) as response, download.open("wb") as output:
                shutil.copyfileobj(response, output)
            if checksum(download) != expected:
                raise ValueError(f"SHA-256 tidak cocok untuk {name}")
            pending.append(download)

        for download in pending:
            download.replace(directory / download.name)
            print(f"{download.name} terverifikasi dan terpasang")


if __name__ == "__main__":
    try:
        install_models()
    except (OSError, ValueError) as error:
        raise SystemExit(f"Pemasangan model gagal: {error}") from None
