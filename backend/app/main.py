"""API do Cooper.

GET /grupos, /grupos/{id} e /metricas já são reais (backend/app/servico.py).
POST /relatos: extração pelo LLM (backend/app/extracao.py); sem chave ou se o LLM falhar, cai na regex.
POST /grupos/{id}/dossie: números por código + modus operandi e próximos passos pelo LLM (backend/app/dossie.py),
com cache em cache/dossie/.
"""
import json
from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

import os

from . import dossie as dossie_mod
from . import servico
from .kits import buscar_kits
from .contrato import (Dossie, DetalheGrupo, Metricas, Modo, NovoRelato, RespostaGrupos, RespostaRelato)
from .extracao import extrair_um
from .regex_base import extrair

RAIZ = Path(__file__).resolve().parents[2]
MOCK = RAIZ / "mock"

app = FastAPI(title="Cooper")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def _mock(nome: str):
    return json.loads((MOCK / nome).read_text(encoding="utf-8"))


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
    d = dossie_mod.gerar(grupo_id)
    if d is None:
        raise HTTPException(404, f"grupo {grupo_id} não existe")
    return d


@app.post("/relatos", response_model=RespostaRelato)
def novo_relato(r: NovoRelato):
    relato_id = f"R-NOVO-{uuid4()}"
    extracao, por_regras = None, True
    if os.environ.get("GEMINI_API_KEY") or os.environ.get("ANTHROPIC_API_KEY"):
        extracao = extrair_um(relato_id, r.texto)
        por_regras = extracao.revisar          # LLM falhou: usa a regex abaixo
    if extracao is None or por_regras:
        extracao = extrair(relato_id, r.texto)
    return RespostaRelato(relato_id=relato_id, extracao=extracao, extracao_por_regras=por_regras,
                         kits=buscar_kits(r.texto, extracao), **servico.ligar_novo(extracao))


@app.get("/metricas", response_model=Metricas)
def metricas():
    return servico.metricas()


@app.on_event("startup")
def aquecer():
    # calcula os dois modos ao subir (calibração vem de dados/calibracao.json, não é refeita aqui)
    servico.respostas_grupos("chave")
    servico.respostas_grupos("completo")
