"""Extração "oráculo": monta a Extracao direto do gabarito, com as grafias sujas do relato.

Serve para testar ligação e métricas antes da extração real (LLM) ficar pronta.
O ligar.py não sabe a diferença: recebe Extracao nos dois casos.
"""
from __future__ import annotations

import json
from pathlib import Path

from backend.app.contrato import Assinatura, Campo, ChavePix, Extracao, Relato

AQUI = Path(__file__).parent


def carregar_gabarito() -> dict:
    return json.loads((AQUI / "gabarito.json").read_text(encoding="utf-8"))


def _c(v):
    return Campo(valor=v, evidencia=v) if v else None


def extracao(f: dict) -> Extracao:
    t = f["tracos"]
    chaves = [ChavePix(tipo=tr["chave_tipo"], valor=tr["chave"], evidencia=tr["chave"])
              for tr in f["transferencias"] if tr["chave"]]
    tels = [_c(f["telefone_golpista"])] if f.get("telefone_golpista") else []
    tr0 = f["transferencias"][0]
    return Extracao(
        relato_id=f["id"],
        chaves_pix=chaves or None,
        telefones_golpista=tels or None,
        nome_recebedor=_c(tr0["recebedor"]),
        banco_destino=_c(tr0["banco_destino"]),
        valor_total=_c(str(f["valor"])),
        data_fato=_c(f["data"]),
        canal=_c(f["canal"]),
        roteiro_tipo=_c(f["roteiro_tipo"]),
        assinatura=Assinatura(**{k: _c(v) for k, v in t.items()}),
    )


def relato(f: dict, texto: str = "") -> Relato:
    return Relato(id=f["id"], data=f["data"], municipio=f["municipio"], uf=f["uf"], valor=f["valor"],
                  banco_vitima=f["banco_vitima"], idade_vitima=f["idade_vitima"], texto=texto)
