"""Start the local API and compiled UI together, without file watchers."""

import os
import signal
import subprocess
import sys
import time
import webbrowser
from pathlib import Path
from urllib.request import urlopen

FRONTEND = Path(__file__).resolve().parents[1] / "frontend"
VITE = FRONTEND / "node_modules/.bin/vite"


def wait_ready(url, processes):
    deadline = time.monotonic() + 30
    while time.monotonic() < deadline:
        if any(child.poll() is not None for child in processes):
            raise SystemExit("Un service a quitté au démarrage.")
        try:
            with urlopen(url, timeout=1):
                return
        except OSError:
            time.sleep(0.15)
    raise SystemExit(f"Service indisponible après 30 secondes sur {url}")


def main():
    subprocess.run([VITE, "build"], cwd=FRONTEND, check=True)
    children = []
    try:
        children.append(
            subprocess.Popen(
                [
                    sys.executable,
                    "-m",
                    "uvicorn",
                    "investor.api:app",
                    "--host",
                    "127.0.0.1",
                    "--port",
                    "8000",
                ],
                env={
                    **os.environ,
                    "OPENBLAS_NUM_THREADS": "1",
                    "MKL_NUM_THREADS": "1",
                    "OMP_NUM_THREADS": "1",
                },
                start_new_session=True,
            )
        )
        wait_ready("http://127.0.0.1:8000/api/health", children)
        children.append(
            subprocess.Popen(
                [
                    VITE,
                    "preview",
                    "--host",
                    "127.0.0.1",
                    "--port",
                    "5173",
                    "--strictPort",
                ],
                cwd=FRONTEND,
                start_new_session=True,
            )
        )
        wait_ready("http://127.0.0.1:5173/api/health", children)
        if os.getenv("INVESTOR_OPEN_BROWSER", "1") != "0":
            webbrowser.open("http://localhost:5173")
        while all(child.poll() is None for child in children):
            time.sleep(0.5)
        raise SystemExit("Un service a quitté.")
    finally:
        for child in children:
            if child.poll() is None:
                child.terminate()
        for child in children:
            child.wait()


if __name__ == "__main__":
    signal.signal(signal.SIGTERM, signal.default_int_handler)
    try:
        main()
    except KeyboardInterrupt:
        pass
