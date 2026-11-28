"""Entrada da função Python na Vercel.

A Vercel encaminha /api/* para cá com o caminho original, então montamos a
API do Cooper em /api: /api/saude -> /saude, /api/relatos -> /relatos etc.
Local continua igual: `make api` sobe backend.app.main:app em :8000.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi import FastAPI  # noqa: E402

from backend.app import main as cooper  # noqa: E402

app = FastAPI(title="Cooper (Vercel)")
app.mount("/api", cooper.app)


@app.on_event("startup")
def aquecer():
    # app montado não recebe o startup do pai; aquece aqui
    cooper.aquecer()
