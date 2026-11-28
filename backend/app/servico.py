"""Camada entre ligar.py e as rotas: tudo devolvido já no formato do contrato.

Para o P2 (rotas): use só estas funções.
    respostas_grupos(modo) -> RespostaGrupos      GET /grupos?modo=
    detalhe_grupo(gid)     -> DetalheGrupo         GET /grupos/{id}
    numeros_dossie(gid)    -> dict                 base com números do dossiê (o LLM nunca soma)
    ligar_novo(extracao)   -> dict                 POST /relatos (depois da extração)
    metricas()             -> Metricas             GET /metricas

Extrações: lê cache/extracao/<relato_id>.json (um Extracao por arquivo, gravado pelo P2).
Relato sem extração no cache cai no oráculo do gabarito e é contado em `fonte_extracao()`.
Conjunto exibido: os 20% de teste (`COOPER_CONJUNTO=todos` para os 300).
"""
from __future__ import annotations

import json
import math
import os
from collections import Counter
from functools import lru_cache
from pathlib import Path
from typing import Optional

import networkx as nx

from .contrato import (Aresta, ChaveAtiva, DetalheGrupo, PontoTempo, Entidade, Extracao, GrupoResumo, Ligacao, Metricas, No, NumerosChave,
                       Relato, RelatoNoGrupo, RespostaGrupos)
from .alertas import laranjas_provaveis
from .ligar import Agrupamento, agrupar, carregar_params, ligar_relato_novo

RAIZ = Path(__file__).resolve().parents[2]
CACHE_EXTRACAO = RAIZ / "cache" / "extracao"
CONJUNTO = os.environ.get("COOPER_CONJUNTO", "teste")
ROTULO_ROTEIRO = {"falsa_central": "Falsa central", "falso_parente": "Falso parente", "loja_falsa": "Loja falsa"}


# ---------- dados ----------
@lru_cache(maxsize=1)
def _relatos() -> dict[str, Relato]:
    from dados.oraculo import carregar_gabarito, relato
    out = {f["id"]: relato(f, "") for f in carregar_gabarito()["relatos"]}
    arq = RAIZ / "dados" / "relatos.json"
    if arq.exists():
        for r in json.loads(arq.read_text(encoding="utf-8")):
            out[r["id"]] = Relato(**{k: v for k, v in r.items() if k in Relato.model_fields})
    return out


@lru_cache(maxsize=1)
def _ids() -> list[str]:
    split = json.loads((RAIZ / "dados" / "split.json").read_text(encoding="utf-8"))
    return sorted(split[CONJUNTO]) if CONJUNTO in split else sorted(_relatos())


_FONTE: Counter = Counter()


@lru_cache(maxsize=1)
def _extracoes() -> dict[str, Extracao]:
    """Extração do LLM (cache/extracao/). O que faltar no cache cai na regex, lida do texto.

    O gabarito (oráculo) só entra com COOPER_ORACULO=1, para desenvolvimento: a demo nunca o usa.
    """
    out = {}
    usar_oraculo = os.environ.get("COOPER_ORACULO") == "1"
    rel = _relatos()
    oraculo = None
    for r in _ids():
        p = CACHE_EXTRACAO / f"{r}.json"
        if p.exists():
            out[r] = Extracao(**json.loads(p.read_text(encoding="utf-8")))
            _FONTE["cache"] += 1
        elif usar_oraculo:
            if oraculo is None:
                from dados.oraculo import carregar_gabarito, extracao
                oraculo = ({f["id"]: f for f in carregar_gabarito()["relatos"]}, extracao)
            out[r] = oraculo[1](oraculo[0][r])
            _FONTE["oraculo"] += 1
        else:
            from .regex_base import extrair
            out[r] = extrair(r, rel[r].texto)
            _FONTE["regex"] += 1
    return out


def fonte_extracao() -> dict:
    _extracoes()
    return dict(_FONTE)


def extracoes_do_cache(ids: list[str]) -> list[Extracao]:
    """Usado por metricas --fonte cache."""
    return [Extracao(**json.loads((CACHE_EXTRACAO / f"{r}.json").read_text(encoding="utf-8"))) for r in ids
            if (CACHE_EXTRACAO / f"{r}.json").exists()]


@lru_cache(maxsize=2)
def _ag(modo: str) -> Agrupamento:
    return agrupar(list(_extracoes().values()), modo, carregar_params())


def recarregar():
    for f in (_relatos, _ids, _extracoes, _ag, _layout, metricas, alertas):
        f.cache_clear()
    _FONTE.clear()


# ---------- grupos ----------
def _prejuizo(ms) -> float:
    rel = _relatos()
    return round(sum(rel[m].valor or 0 for m in ms), 2)


def _rotulo(ag: Agrupamento, ms: list[str]) -> tuple[str, Optional[str]]:
    P = ag.pistas
    rot = Counter(P[m].roteiro for m in ms if P[m].roteiro).most_common(1)
    roteiro = rot[0][0].replace(" ", "_") if rot else None
    nomes = Counter(n for m in ms for n in P[m].tracos.get("nome_completo", set())).most_common(1)
    primeiro = Counter(n for m in ms for n in P[m].tracos.get("primeiro_nome", set())).most_common(1)
    quem = (nomes[0][0] if nomes else primeiro[0][0] if primeiro else "").title()
    base = ROTULO_ROTEIRO.get(roteiro or "", (roteiro or "Golpe").replace("_", " ").capitalize())
    return (f"{base} — {quem}" if quem else base), roteiro


def _resumos(ag: Agrupamento) -> list[GrupoResumo]:
    out = []
    for g, ms in ag.grupos.items():
        rot, roteiro = _rotulo(ag, ms)
        out.append(GrupoResumo(id=g, rotulo=rot, n_relatos=len(ms), prejuizo=_prejuizo(ms),
                               confianca=ag.confianca_grupo[g], roteiro_tipo=roteiro))
    return out


@lru_cache(maxsize=2)
def _layout(modo: str) -> dict[str, tuple[float, float]]:
    """Posições no backend: cada grupo num anel próprio numa grade; isolados numa faixa à direita."""
    ag = _ag(modo)
    pos = {}
    grupos = list(ag.grupos.items())
    cols = max(1, math.ceil(math.sqrt(len(grupos))))
    for i, (g, ms) in enumerate(grupos):
        cx, cy = 260 * (i % cols) + 150, 260 * (i // cols) + 150
        G = nx.Graph()
        G.add_nodes_from(ms)
        chaves = {v for m in ms for v in ag.pistas[m].nucleo}
        for v in chaves:
            for m in ms:
                if v in ag.pistas[m].nucleo:
                    G.add_edge(m, v)
        sub = nx.spring_layout(G, seed=7, k=0.6) if len(G) > 1 else {ms[0]: (0, 0)}
        raio = 40 + 6 * math.sqrt(len(G))
        for n, (x, y) in sub.items():
            pos[n if n.startswith("R-") else f"{g}|{n}"] = (round(cx + raio * x, 1), round(cy + raio * y, 1))
    soltos = [r for r, g in ag.grupo_de.items() if g is None]
    x0 = 260 * cols + 120
    for j, r in enumerate(soltos):
        pos[r] = (x0 + 60 * (j % 4), 80 + 60 * (j // 4))
    return pos


@lru_cache(maxsize=2)
def alertas(modo: str = "completo") -> dict[str, dict]:
    """chave normalizada (ex.: 'email:x@y.com') → alerta de possível laranja."""
    return laranjas_provaveis(_ag(modo).pistas, _relatos())


def respostas_grupos(modo: str = "completo") -> RespostaGrupos:
    ag = _ag(modo)
    pos = _layout(modo)
    al = alertas(modo)
    nos, arestas = [], []
    for r, g in ag.grupo_de.items():
        x, y = pos.get(r, (0, 0))
        nos.append(No(id=r, tipo="relato", rotulo=r, grupo_id=g, x=x, y=y))
    for g, ms in ag.grupos.items():
        vistos = set()
        for m in ms:
            for v in ag.pistas[m].nucleo:
                nid = f"{g}|{v}"
                usados = [x for x in ms if v in ag.pistas[x].nucleo]
                if len(usados) < 2:
                    continue
                if nid not in vistos:
                    vistos.add(nid)
                    x, y = pos.get(nid, (0, 0))
                    tipo = "telefone" if v.startswith("telefone:") else "chave"
                    nos.append(No(id=nid, tipo=tipo, rotulo=v.split(":", 1)[1], grupo_id=g, x=x, y=y,
                                  status="laranja_provavel" if v in al else None))
                arestas.append(Aresta(origem=m, destino=nid, tipo="telefone" if v.startswith("telefone:") else "chave",
                                      confianca="alta"))
    for l in ag.ligacoes:
        if l.confianca != "alta":
            a = l.a if l.a.startswith("R-") else l.a
            arestas.append(Aresta(origem=a, destino=l.b, tipo="traco", confianca=l.confianca))
    ligados = sum(1 for g in ag.grupo_de.values() if g)
    n = len(ag.grupo_de)
    numeros = NumerosChave(relatos=n, grupos=len(ag.grupos),
                           prejuizo_agrupado=_prejuizo([r for r, g in ag.grupo_de.items() if g]),
                           pct_ligados=round(100 * ligados / n, 1) if n else 0.0,
                           laranjas_provaveis=len(al),
                           fonte=f"{n} relatos de {'teste' if CONJUNTO == 'teste' else 'todos'}, dados sintéticos")
    return RespostaGrupos(modo=modo, numeros=numeros, grupos=_resumos(ag), nos=nos, arestas=arestas)


def detalhe_grupo(gid: str, modo: str = "completo") -> Optional[DetalheGrupo]:
    ag = _ag(modo)
    ms = ag.grupos.get(gid)
    if not ms:
        return None
    rel, ex = _relatos(), _extracoes()
    resumo = next(g for g in _resumos(ag) if g.id == gid)
    ent = {}
    for m in ms:
        for v in ag.pistas[m].nucleo:
            tipo = "telefone" if v.startswith("telefone:") else "chave_pix"
            ent.setdefault((tipo, v.split(":", 1)[1]), []).append(m)
        for k, vs in ag.pistas[m].tracos.items():
            if k in ("primeiro_nome", "protocolo_prefixo"):
                continue
            for v in vs:
                ent.setdefault((k, v), []).append(m)
    al = alertas(modo)
    norm = {v.split(":", 1)[1]: v for m in ms for v in ag.pistas[m].nucleo}
    entidades = []
    for (t, v), rs in ent.items():
        a = al.get(norm.get(v, "")) if t == "chave_pix" else None
        entidades.append(Entidade(tipo=t, valor=v, relatos=sorted(set(rs)),
                                  status="laranja_provavel" if a else None, motivo=a["motivo"] if a else None))
    entidades.sort(key=lambda e: (e.status is None, -len(e.relatos), e.tipo))
    lig = []
    for l in ag.ligacoes:
        if l.a in ms or l.b in ms:
            lig.append(Ligacao(relato_a=_rep(l.a, ms), relato_b=_rep(l.b, ms), tracos=l.tracos, motivo=l.motivo,
                               confianca=l.confianca))
    return DetalheGrupo(grupo=resumo, relatos=[RelatoNoGrupo(relato=rel[m], extracao=ex[m]) for m in ms],
                        entidades=entidades, ligacoes=lig, linha_do_tempo=linha_do_tempo(ms, ag))


def linha_do_tempo(ms: list[str], ag: Agrupamento) -> list[PontoTempo]:
    """Semanas (segunda a domingo) do primeiro ao último relato, sem pular semana vazia."""
    from datetime import date, timedelta
    rel = _relatos()
    datados = [(date.fromisoformat(rel[m].data), m) for m in ms if rel[m].data]
    if not datados:
        return []
    ini = min(d for d, _ in datados)
    ini -= timedelta(days=ini.weekday())
    fim = max(d for d, _ in datados)
    vistas, out = set(), []
    while ini <= fim:
        sem = sorted(m for d, m in datados if ini <= d < ini + timedelta(days=7))
        chaves = {}
        for m in sem:
            for v in ag.pistas[m].nucleo:
                if not v.startswith("telefone:"):
                    chaves.setdefault(v.split(":", 1)[1], []).append(m)
        novas = sorted(c for c in chaves if c not in vistas)
        vistas |= set(chaves)
        out.append(PontoTempo(inicio=ini.isoformat(), fim=(ini + timedelta(days=6)).isoformat(), relatos=sem,
                              prejuizo=_prejuizo(sem),
                              chaves=[ChaveAtiva(valor=c, relatos=sorted(rs)) for c, rs in sorted(chaves.items())],
                              chaves_novas=novas))
        ini += timedelta(days=7)
    return out


def _rep(x: str, ms: list[str]) -> str:
    return x if x in ms or not ms else x


def numeros_dossie(gid: str) -> Optional[dict]:
    """Os números do dossiê, calculados por código. O LLM escreve só modus operandi e próximos passos."""
    ag = _ag("completo")
    ms = ag.grupos.get(gid)
    if not ms:
        return None
    rel = _relatos()
    datas = sorted(rel[m].data for m in ms if rel[m].data)
    vol = Counter()
    for m in ms:
        for v in ag.pistas[m].nucleo:
            if not v.startswith("telefone:") or True:
                vol[v] += 1
    idosos = [m for m in ms if (rel[m].idade_vitima or 0) >= 60]
    return {
        "grupo_id": gid,
        "vitimas": len(ms),
        "prejuizo": _prejuizo(ms),
        "periodo": [datas[0], datas[-1]] if datas else None,
        "chaves_por_volume": [{"valor": v, "relatos": sorted(m for m in ms if v in ag.pistas[m].nucleo)}
                              for v, _ in vol.most_common()],
        "pct_60_mais": round(100 * len(idosos) / len(ms), 1),
        "alerta_idosos": len(idosos) / len(ms) >= 0.30,
        "relatos": ms,
    }


def ligar_novo(e: Extracao) -> dict:
    return ligar_relato_novo(e, _ag("completo"), carregar_params())


@lru_cache(maxsize=1)
def metricas() -> Metricas:
    from .metricas import avaliar, rotulos_verdade
    gab = json.loads((RAIZ / "dados" / "gabarito.json").read_text(encoding="utf-8"))
    verdade = rotulos_verdade(gab, _ids())
    f = fonte_extracao()
    return Metricas(conjunto=f"{CONJUNTO} ({len(_ids())} relatos; extração: {f.get('cache', 0)} LLM, {f.get('oraculo', 0)} gabarito)",
                    n_relatos=len(_ids()), chave=avaliar(_ag("chave"), verdade), completo=avaliar(_ag("completo"), verdade))
