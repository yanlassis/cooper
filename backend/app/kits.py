"""Catálogo de kits de golpe conhecidos (recuperação): só informa o analista, nunca liga relatos.

buscar_kits(texto, extracao) -> até 2 KitEncontrado, com o trecho do relato que bateu.
Busca fuzzy (rapidfuzz) das frases típicas no texto e na frase_tipica extraída, mais o prefixo
do protocolo. Os kits em dados/kits_conhecidos.json são fictícios. Qualquer erro = lista vazia.
"""
from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Optional

from rapidfuzz import fuzz

from .contrato import Extracao, KitEncontrado

ARQ = Path(__file__).resolve().parents[2] / "dados" / "kits_conhecidos.json"
LIMIAR = 88          # partial_ratio mínimo: conservador
MAX_KITS = 2
NOTA = "frase de kit, não liga relatos sozinha"


@lru_cache(maxsize=1)
def _catalogo() -> list[dict]:
    return json.loads(ARQ.read_text(encoding="utf-8"))


def _trecho(frase: str, texto: str) -> str:
    """Pedaço literal do relato que melhor casa com a frase."""
    al = fuzz.partial_ratio_alignment(frase.lower(), texto.lower())
    if al is None:
        return frase
    ini, fim = al.dest_start, al.dest_end
    while ini > 0 and texto[ini - 1].isalnum():       # não corta palavra no começo
        ini -= 1
    while fim < len(texto) and texto[fim].isalnum():  # nem no fim
        fim += 1
    return texto[ini:fim].strip(" ,.;:")


def _buscar(texto: str, extracao: Optional[Extracao]) -> list[KitEncontrado]:
    texto = texto or ""
    fontes = [texto]
    protocolo = ""
    a = extracao.assinatura if extracao else None
    if a and a.frase_tipica and a.frase_tipica.valor:
        fontes.append(a.frase_tipica.valor)
    if a and a.protocolo and a.protocolo.valor:
        protocolo = a.protocolo.valor.upper()
    protocolos_texto = {m.upper() for m in re.findall(r"\b[A-Za-z]{2,4}-", texto)}

    achados = []
    for kit in _catalogo():
        melhor, trecho = 0.0, ""
        for frase in kit.get("frases_tipicas", []):
            for fonte in fontes:
                if len(fonte) < len(frase) * 0.6:
                    continue
                s = fuzz.partial_ratio(frase.lower(), fonte.lower())
                if s > melhor:
                    melhor, trecho = s, _trecho(frase, fonte)
        if melhor < LIMIAR:
            continue
        pref = [p for p in kit.get("protocolos", []) if protocolo.startswith(p.upper()) or p.upper() in protocolos_texto]
        pontuacao = min(100.0, melhor + (5 if pref else 0))
        achados.append(KitEncontrado(id=kit["id"], nome=kit["nome"], trecho=trecho,
                                     pontuacao=round(pontuacao, 1), nota=NOTA))
    achados.sort(key=lambda k: -k.pontuacao)
    return achados[:MAX_KITS]


def buscar_kits(texto: str, extracao: Optional[Extracao] = None) -> list[KitEncontrado]:
    try:
        return _buscar(texto, extracao)
    except Exception:
        return []
