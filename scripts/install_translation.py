"""Install the Argos OPUS-MT English/French model in the local data directory.

Jörg Tiedemann and Santhosh Thottingal, OPUS-MT, EAMT 2020, CC BY 4.0.
Run with uv run scripts/install_translation.py then restart the import worker.
"""

import hashlib
import io
import os
import zipfile
from pathlib import Path

import httpx

if __name__ == "__main__":
    root = Path(
        os.environ.get(
            "INVESTOR_DATA_DIR", Path(__file__).resolve().parents[1] / "data"
        )
    )
    response = httpx.get(
        "https://argos-net.com/v1/translate-en_fr-1_9.argosmodel",
        timeout=90,
        follow_redirects=True,
    )
    response.raise_for_status()
    if (
        hashlib.sha256(response.content).hexdigest()
        != "3a65ed83364f4e7b06e30f9dd823db1934899ed3ce839e63f46dc7b09dc797b4"
    ):
        raise ValueError("Empreinte du modèle inattendue")
    with zipfile.ZipFile(io.BytesIO(response.content)) as archive:
        archive.extractall(root / "models")
