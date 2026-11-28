"""API do Cooper. Por enquanto serve mock/ (o front já pode integrar); as rotas reais entram no lugar."""
import json
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .contrato import (Dossie, DetalheGrupo, Metricas, Modo, NovoRelato, RespostaGrupos, RespostaRelato)

RAIZ = Path(__file__).resolve().parents[2]
MOCK = RAIZ / "mock"

app = FastAPI(title="Cooper")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def _mock(nome: str):
    return json.loads((MOCK / nome).read_text())


@app.get("/saude")
def saude():
    return {"ok": True}


@app.get("/grupos", response_model=RespostaGrupos)
def grupos(modo: Modo = "completo"):
    return _mock(f"grupos_{modo}.json")


@app.get("/grupos/{grupo_id}", response_model=DetalheGrupo)
def grupo(grupo_id: str):
    if grupo_id != "G-01":
        raise HTTPException(404, "mock só tem G-01")
    return _mock("grupo_G-01.json")


@app.post("/grupos/{grupo_id}/dossie", response_model=Dossie)
def dossie(grupo_id: str):
    return {**_mock("dossie_G-01.json"), "grupo_id": grupo_id}


@app.post("/relatos", response_model=RespostaRelato)
def novo_relato(r: NovoRelato):
    return _mock("relato_novo.json")


@app.get("/metricas", response_model=Metricas)
def metricas():
    return _mock("metricas.json")
