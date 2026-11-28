"""Testes de QA e contrato da API do Cooper (P4).

Cobre:
- Registro de todas as rotas do contrato em backend/app/main.py
- Execução de cada endpoint (/saude, /grupos, /grupos/{id}, /metricas, /dossie, /relatos)
- Validação das respostas contra os modelos Pydantic de backend/app/contrato.py
- Consistência entre mock/ e frontend/public/mock/
- Contraste só chave × chave + traços e integridade do grafo (arestas e posições)
"""
import json
import time
from pathlib import Path

import pytest
from fastapi import HTTPException

from backend.app import main
from backend.app.contrato import (
    DetalheGrupo,
    Dossie,
    Metricas,
    NovoRelato,
    RespostaGrupos,
    RespostaRelato,
)

RAIZ = Path(__file__).resolve().parents[2]
MOCK_DIR = RAIZ / "mock"
FRONT_MOCK_DIR = RAIZ / "frontend" / "public" / "mock"


def test_rotas_do_contrato_estao_registradas():
    rotas = {(r.path, tuple(sorted(r.methods))) for r in main.app.routes if hasattr(r, "methods")}
    esperadas = [
        ("/saude", "GET"),
        ("/grupos", "GET"),
        ("/grupos/{grupo_id}", "GET"),
        ("/grupos/{grupo_id}/dossie", "POST"),
        ("/relatos", "POST"),
        ("/metricas", "GET"),
    ]
    for path, metodo in esperadas:
        assert any(p == path and metodo in ms for p, ms in rotas), f"rota ausente: {metodo} {path}"


def test_saude_responde_ok():
    body = main.saude()
    assert body["ok"] is True
    assert "extracao" in body


def test_grupos_modos_chave_e_completo():
    t0 = time.perf_counter()
    raw_chave = main.grupos("chave")
    raw_comp = main.grupos("completo")
    duracao = time.perf_counter() - t0

    assert duracao < 15.0, f"GET /grupos demorou demais: {duracao:.2f}s"

    g_chave = RespostaGrupos.model_validate(raw_chave)
    g_comp = RespostaGrupos.model_validate(raw_comp)

    assert g_chave.modo == "chave"
    assert g_comp.modo == "completo"
    assert g_chave.numeros.relatos == g_comp.numeros.relatos > 0
    assert len(g_comp.grupos) > 0
    assert len(g_comp.nos) > 0
    # Modo completo deve consolidar em menos grupos (ou igual) que o modo só chave
    assert g_comp.numeros.grupos <= g_chave.numeros.grupos
    # Toda aresta deve referenciar nós existentes no grafo
    ids_nos = {n.id for n in g_comp.nos}
    for a in g_comp.arestas:
        assert a.origem in ids_nos and a.destino in ids_nos


def test_detalhe_grupo_valido_e_404():
    grupos = RespostaGrupos.model_validate(main.grupos("completo")).grupos
    assert grupos, "deveria haver ao menos um grupo no modo completo"
    gid = grupos[0].id

    detalhe = DetalheGrupo.model_validate(main.grupo(gid))
    assert detalhe.grupo.id == gid
    assert len(detalhe.relatos) == detalhe.grupo.n_relatos

    with pytest.raises(HTTPException) as exc:
        main.grupo("G-NAO-EXISTE")
    assert exc.value.status_code == 404


def test_dossie_respeita_contrato():
    dossie = Dossie.model_validate(main.dossie("G-01"))
    assert dossie.grupo_id == "G-01"
    assert len(dossie.secoes) >= 1
    for sec in dossie.secoes:
        assert sec.titulo
        assert len(sec.frases) >= 1


def test_post_relatos_respeita_contrato():
    payload = NovoRelato(
        texto=(
            "Recebi ligação da falsa central, atendente Ricardo Menezes, "
            "protocolo SEG-771204, telefone (11) 9 0533-0697."
        )
    )
    resp = RespostaRelato.model_validate(main.novo_relato(payload))
    assert resp.relato_id
    assert resp.motivo


def test_metricas_contraste_chave_vs_completo():
    m = Metricas.model_validate(main.metricas())
    assert m.n_relatos > 0
    assert m.completo.ari >= m.chave.ari
    assert m.completo.quadrilhas_recuperadas >= m.chave.quadrilhas_recuperadas
    assert m.completo.ligacoes_falsas == 0


def test_mocks_validos_e_sincronizados_com_front():
    esquemas = {
        "grupos_chave.json": RespostaGrupos,
        "grupos_completo.json": RespostaGrupos,
        "grupo_G-01.json": DetalheGrupo,
        "dossie_G-01.json": Dossie,
        "relato_novo.json": RespostaRelato,
        "metricas.json": Metricas,
    }
    for nome, modelo in esquemas.items():
        mock_back = MOCK_DIR / nome
        mock_front = FRONT_MOCK_DIR / nome
        assert mock_back.exists(), f"faltando {mock_back}"
        assert mock_front.exists(), f"faltando {mock_front}"
        dados_back = json.loads(mock_back.read_text(encoding="utf-8"))
        dados_front = json.loads(mock_front.read_text(encoding="utf-8"))
        modelo.model_validate(dados_back)
        assert dados_back == dados_front, f"mock desincronizado no front: {nome}"
