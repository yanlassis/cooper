"""API do Cooper.

GET /grupos, /grupos/{id} e /metricas já são reais (backend/app/servico.py).
POST /relatos usa extração por regras até a integração com o LLM.
POST /grupos/{id}/dossie ainda serve mock/.
"""
import json
from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from . import servico
from .contrato import (Dossie, DetalheGrupo, Metricas, Modo, NovoRelato, RespostaGrupos, RespostaRelato)
from .regex_base import extrair

RAIZ = Path(__file__).resolve().parents[2]
MOCK = RAIZ / "mock"

app = FastAPI(title="Cooper")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def _mock(nome: str):
    return json.loads((MOCK / nome).read_text())


@app.get("/saude")
def saude():
    return {"ok": True, "extracao": servico.fonte_extracao()}


@app.get("/grupos", response_model=RespostaGrupos)
def grupos(modo: Modo = "completo"):
    return servico.respostas_grupos(modo)


@app.get("/grupos/{grupo_id}", response_model=DetalheGrupo)
def grupo(grupo_id: str):
    d = servico.detalhe_grupo(grupo_id)
    if d is None:
        raise HTTPException(404, f"grupo {grupo_id} não existe")
    return d


@app.post("/grupos/{grupo_id}/dossie", response_model=Dossie)
def dossie(grupo_id: str):
    return {**_mock("dossie_G-01.json"), "grupo_id": grupo_id}


@app.post("/relatos", response_model=RespostaRelato)
def novo_relato(r: NovoRelato):
    relato_id = f"R-NOVO-{uuid4()}"
    extracao = extrair(relato_id, r.texto)
    return RespostaRelato(relato_id=relato_id, extracao=extracao, extracao_por_regras=True,
                         **servico.ligar_novo(extracao))


@app.get("/metricas", response_model=Metricas)
def metricas():
    return servico.metricas()


@app.on_event("startup")
def aquecer():
    # calcula os dois modos ao subir (calibração vem de dados/calibracao.json, não é refeita aqui)
    servico.respostas_grupos("chave")
    servico.respostas_grupos("completo")
