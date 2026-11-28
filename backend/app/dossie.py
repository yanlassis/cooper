"""Dossiê de um grupo (POST /grupos/{id}/dossie).

Números (vítimas, prejuízo, período, chaves por volume, % de 60+) vêm de servico.numeros_dossie: código, nunca o LLM.
O LLM escreve só "Modus operandi" e "Próximos passos", lendo os relatos do grupo. Toda frase precisa citar
relatos [R-xxx]; o código confere cada citação contra os membros do grupo e descarta frase sem citação válida.
Cache em cache/dossie/<grupo>.json (o modo sem chave depende dele).

    python -m backend.app.dossie            # gera o dossiê de todos os grupos que faltam no cache
"""
from __future__ import annotations

import argparse
import json
from datetime import datetime
from pathlib import Path
from typing import Optional

from . import servico
from .contrato import Dossie, FraseDossie, SecaoDossie
from .extracao import chamar_llm_esquema

RAIZ = Path(__file__).resolve().parents[2]
CACHE = RAIZ / "cache" / "dossie"
MAX_RELATOS_NO_PROMPT = 40

ESQUEMA = {
    "type": "object",
    "properties": {
        "modus_operandi": {"type": "array", "items": {
            "type": "object", "properties": {"texto": {"type": "string"},
                                             "citacoes": {"type": "array", "items": {"type": "string"}}},
            "required": ["texto", "citacoes"]}},
        "proximos_passos": {"type": "array", "items": {
            "type": "object", "properties": {"texto": {"type": "string"},
                                             "citacoes": {"type": "array", "items": {"type": "string"}}},
            "required": ["texto", "citacoes"]}},
    },
    "required": ["modus_operandi", "proximos_passos"],
}

PROMPT = """Você é analista de fraude de um banco e está montando um dossiê para pedir bloqueio e investigação.
Abaixo estão relatos de vítimas que o sistema ligou à mesma quadrilha. Escreva em português simples:

1. modus_operandi: de 2 a 4 frases sobre COMO a quadrilha age (canal, quem diz ser, o que pede, traços que repete:
   nome usado, telefone de contato, link, protocolo, frases).
2. proximos_passos: de 2 a 3 ações para o analista (ex.: pedir bloqueio cautelar das chaves ativas, contatar as
   vítimas, comunicar a polícia). Não invente fatos.

Regras:
- Cada frase cita os relatos que a sustentam, pelo id exato (ex.: "R-012"), na lista `citacoes`.
- Use só ids que aparecem abaixo. Não escreva números de vítimas ou de prejuízo: isso o sistema calcula.

Relatos:
{relatos}
"""


def _brl(v: float) -> str:
    return f"R$ {v:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def _data(iso: str) -> str:
    a, m, d = iso.split("-")
    return f"{d}/{m}/{a}"


def _secoes_por_codigo(n: dict) -> tuple[SecaoDossie, SecaoDossie]:
    ms = n["relatos"]
    per = f" entre {_data(n['periodo'][0])} e {_data(n['periodo'][1])}" if n.get("periodo") else ""
    resumo = [FraseDossie(texto=f"{n['vitimas']} vítimas e {_brl(n['prejuizo'])} de prejuízo{per}.", citacoes=ms)]
    if n.get("alerta_idosos"):
        resumo.append(FraseDossie(texto=f"{n['pct_60_mais']:.0f}% das vítimas têm 60 anos ou mais.", citacoes=ms))
    chaves = []
    for c in n["chaves_por_volume"][:6]:
        tipo, valor = c["valor"].split(":", 1)
        rotulo = "telefone" if tipo == "telefone" else f"chave Pix {tipo}"
        chaves.append(FraseDossie(texto=f"{valor} ({rotulo}) aparece em {len(c['relatos'])} relato(s).",
                                  citacoes=c["relatos"]))
    return SecaoDossie(titulo="Resumo", frases=resumo), SecaoDossie(titulo="Chaves e contas", frases=chaves)


def _conferir(frases: list[dict], membros: set[str]) -> list[FraseDossie]:
    out = []
    for f in frases or []:
        cit = [c for c in dict.fromkeys(f.get("citacoes") or []) if c in membros]
        texto = (f.get("texto") or "").strip()
        if texto and cit:
            out.append(FraseDossie(texto=texto, citacoes=cit))
    return out


def _secoes_llm(ms: list[str]) -> tuple[SecaoDossie, SecaoDossie]:
    rel = servico._relatos()
    amostra = ms[:MAX_RELATOS_NO_PROMPT]
    prompt = PROMPT.format(relatos="\n\n".join(f"[{m}] {rel[m].texto}" for m in amostra))
    resp = chamar_llm_esquema(prompt, ESQUEMA)
    membros = set(ms)
    return (SecaoDossie(titulo="Modus operandi", frases=_conferir(resp.get("modus_operandi"), membros)),
            SecaoDossie(titulo="Próximos passos", frases=_conferir(resp.get("proximos_passos"), membros)))


def _membros_do_cache(d: Dossie) -> set[str]:
    """A frase do Resumo cita todos os relatos do grupo (ver _secoes_por_codigo)."""
    resumo = next((s for s in d.secoes if s.titulo == "Resumo" and s.frases), None)
    return set(resumo.frases[0].citacoes) if resumo else set()


def ler_cache(gid: str, membros: Optional[set[str]] = None) -> Optional[Dossie]:
    """Dossiê em cache, só se foi gerado para os mesmos relatos.

    O id do grupo (G-01, G-02...) muda quando muda a ligação ou a extração, e um cache antigo
    descreveria outra quadrilha. Com `membros`, o cache só vale se o grupo tiver os mesmos relatos.
    """
    p = CACHE / f"{gid}.json"
    if not p.exists():
        return None
    d = Dossie(**{**json.loads(p.read_text(encoding="utf-8")), "do_cache": True})
    if membros is not None and _membros_do_cache(d) != membros:
        print(f"dossiê em cache de {gid} é de outro conjunto de relatos: ignorado")
        return None
    return d


def gerar(gid: str, usar_cache: bool = True) -> Optional[Dossie]:
    """Dossiê do grupo, ou None se o grupo não existe. Sem LLM, sai só a parte calculada por código."""
    n = servico.numeros_dossie(gid)
    if n is None:
        return None
    if usar_cache and (d := ler_cache(gid, set(n["relatos"]))):
        return d
    resumo, chaves = _secoes_por_codigo(n)
    try:
        modus, passos = _secoes_llm(n["relatos"])
    except Exception as e:
        print("dossiê sem LLM:", str(e)[:120])
        return Dossie(grupo_id=gid, secoes=[resumo, chaves], gerado_em=datetime.now().isoformat(timespec="seconds"))
    d = Dossie(grupo_id=gid, secoes=[resumo, modus, chaves, passos],
               gerado_em=datetime.now().isoformat(timespec="seconds"))
    try:
        CACHE.mkdir(parents=True, exist_ok=True)
        (CACHE / f"{gid}.json").write_text(json.dumps(d.model_dump(), ensure_ascii=False, indent=1), encoding="utf-8")
    except OSError as e:  # disco só de leitura (Vercel): devolve o dossiê sem gravar o cache
        print("dossiê não gravado no cache:", e)
    return d


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--refazer", action="store_true")
    a = ap.parse_args()
    for g in servico.respostas_grupos("completo").grupos:
        d = gerar(g.id, usar_cache=not a.refazer)
        print(g.id, "ok" if d and len(d.secoes) == 4 else "só números", "(cache)" if d and d.do_cache else "")
