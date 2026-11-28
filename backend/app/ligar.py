"""Ligação de relatos: núcleos por chave/telefone + união de núcleos pelos traços da quadrilha.

Regras (guia, "Ligação por traços"):
  - Núcleo: relatos com chave Pix ou telefone do golpista em comum → confiança alta.
  - Telefone de contato e link/site/perfil = infraestrutura, peso 1,0, unem sozinhos.
  - Nome completo do atendente e formato do protocolo = 0,5 cada; sem infraestrutura,
    só unem os dois juntos.
  - Primeiro nome, começo do protocolo, frase típica = 0,2; nunca unem.
  - Número do visor da ligação não entra (nem está na Extracao).
  - Relato solto entra só no grupo com que tem mais traços (não vira ponte).
  - Roteiro, período e banco de destino só aumentam a confiança; sozinhos nunca unem.
Modo "chave" para nos núcleos; modo "completo" faz a união.
"""
from __future__ import annotations

import json
import re
from collections import defaultdict
from dataclasses import dataclass, field
from itertools import combinations
from pathlib import Path
from typing import Iterable, Optional

from rapidfuzz import fuzz

from . import normalizar as nz
from .contrato import Extracao

RAIZ = Path(__file__).resolve().parents[2]
ARQ_CALIBRACAO = RAIZ / "dados" / "calibracao.json"

PESOS = {
    "telefone_contato": 1.0,
    "link_perfil": 1.0,
    "nome_completo": 0.5,
    "protocolo_formato": 0.5,
    "primeiro_nome": 0.2,
    "protocolo_prefixo": 0.2,
    "frase": 0.2,
}
INFRA = {"telefone_contato", "link_perfil"}
PARAMS_PADRAO = {"limiar": 1.0, "frase_similaridade": 85, "min_suporte": 1}


def carregar_params() -> dict:
    if ARQ_CALIBRACAO.exists():
        return {**PARAMS_PADRAO, **json.loads(ARQ_CALIBRACAO.read_text(encoding="utf-8")).get("params", {})}
    return dict(PARAMS_PADRAO)


# ---------- pistas normalizadas de um relato ----------
@dataclass
class Pistas:
    relato_id: str
    nucleo: set[str] = field(default_factory=set)          # chave:..., telefone:...
    tracos: dict[str, set[str]] = field(default_factory=lambda: defaultdict(set))
    roteiro: Optional[str] = None
    banco_destino: Optional[str] = None
    data: Optional[str] = None
    frases: list[str] = field(default_factory=list)


def _v(c):
    return c.valor if c is not None else None


PARTICULAS = {"de", "da", "do", "dos", "das", "e"}
# Palavras que aparecem logo depois do nome do atendente e não são sobrenome:
# instituição, setor ou o começo da frase ("Ricardo da central do Nubank", "Carlos do Bradesco").
NAO_NOME = {"banco", "central", "seguranca", "setor", "juridico", "fraude", "fraudes", "prevencao",
            "atendimento", "gerente", "atendente", "suporte", "loja", "bradesco", "itau", "nubank",
            "santander", "caixa", "inter", "c6", "picpay", "mercado", "pago", "original", "pan",
            "safra", "sicoob", "sicredi", "bb", "brasil", "me", "que", "disse", "dizendo", "ligou",
            "falou", "falando", "era", "pediu", "mandou", "passou", "chamou", "se", "pra", "para"}


def _nome_completo(c) -> Optional[str]:
    """O LLM às vezes põe só "Ricardo" no valor e "Ricardo Menezes" na evidência: usa o mais completo.

    A partir do valor na evidência, segue enquanto os tokens parecem sobrenome (até 4 palavras):
    para em palavra de instituição/setor/verbo (NAO_NOME) e em número; partícula (de/da/do) só
    passa se o próximo token for sobrenome. Se a evidência tem maiúsculas, o sobrenome também
    precisa começar com maiúscula. As partículas são checadas antes de nz.nome removê-las.
    """
    if c is None:
        return None
    v = nz.nome(c.valor)
    if not v or not c.evidencia:
        return v
    brutos = re.findall(r"[^\W_]+", c.evidencia)
    exige_maiuscula = any(t[:1].isupper() for t in brutos)

    def sobrenome(t: str) -> bool:
        n = nz.texto(t)
        return bool(n) and not t.isdigit() and n not in NAO_NOME and n not in PARTICULAS \
            and (t[:1].isupper() or not exige_maiuscula)

    alvo = v.split()
    for i in range(len(brutos)):
        if [nz.nome(t) for t in brutos[i:i + len(alvo)]] == alvo:
            break
    else:
        return v
    nome, j = brutos[i:i + len(alvo)], i + len(alvo)
    while j < len(brutos) and len(nome) < 4:
        t = brutos[j]
        if nz.texto(t) in PARTICULAS and j + 1 < len(brutos) and sobrenome(brutos[j + 1]):
            j += 1
            continue
        if not sobrenome(t):
            break
        nome.append(t)
        j += 1
    cand = nz.nome(" ".join(nome))
    return cand if cand and len(alvo) < len(cand.split()) <= 4 else v


def pistas(e: Extracao) -> Pistas:
    p = Pistas(relato_id=e.relato_id)
    for ch in e.chaves_pix or []:
        n = nz.chave_pix(ch.tipo, ch.valor)
        if n:
            p.nucleo.add(n)
    for t in e.telefones_golpista or []:
        n = nz.telefone(_v(t))
        if n:
            p.nucleo.add("telefone:" + n)
            # o mesmo número pode aparecer como "contato" em outro relato: os dois são infraestrutura
            p.tracos["telefone_contato"].add(n)
    a = e.assinatura
    if a:
        tel = nz.telefone(_v(a.telefone_contato))
        if tel:
            p.tracos["telefone_contato"].add(tel)
        ln = nz.link(_v(a.link_perfil))
        if ln:
            p.tracos["link_perfil"].add(ln)
        nm = _nome_completo(a.nome_atendente)
        if nm:
            partes = nm.split()
            p.tracos["primeiro_nome"].add(partes[0])
            if len(partes) >= 2:
                p.tracos["nome_completo"].add(nm)
        pr = _v(a.protocolo)
        if pr:
            p.tracos["protocolo_formato"].add(nz.protocolo_formato(pr))
            pre = nz.protocolo_prefixo(pr)
            if pre:
                p.tracos["protocolo_prefixo"].add(pre)
        fr = nz.texto(_v(a.frase_tipica))
        if fr:
            p.frases.append(fr)
    p.roteiro = nz.texto(_v(e.roteiro_tipo))
    p.banco_destino = nz.texto(_v(e.banco_destino))
    p.data = _v(e.data_fato)
    return p


# ---------- union-find ----------
class UF:
    def __init__(self, itens: Iterable[str]):
        self.pai = {i: i for i in itens}

    def achar(self, x):
        while self.pai[x] != x:
            self.pai[x] = self.pai[self.pai[x]]
            x = self.pai[x]
        return x

    def unir(self, a, b):
        ra, rb = self.achar(a), self.achar(b)
        if ra != rb:
            self.pai[rb] = ra
        return ra

    def grupos(self) -> dict[str, list[str]]:
        g = defaultdict(list)
        for i in self.pai:
            g[self.achar(i)].append(i)
        return g


# ---------- perfil de um cluster ----------
@dataclass
class Perfil:
    membros: list[str]
    tracos: dict[str, set[str]]
    frases: list[str]
    roteiros: set[str]


def perfil(membros: list[str], P: dict[str, Pistas]) -> Perfil:
    tr = defaultdict(set)
    frases, rot = [], set()
    for m in membros:
        for k, vs in P[m].tracos.items():
            tr[k] |= vs
        frases += P[m].frases
        if P[m].roteiro:
            rot.add(P[m].roteiro)
    return Perfil(membros, tr, frases, rot)


def comparar(a: Perfil, b: Perfil, params: dict) -> tuple[float, list[str], bool]:
    """Devolve (pontuação, traços em comum, une?)."""
    comuns, score, infra = [], 0.0, False
    for k, peso in PESOS.items():
        if k == "frase":
            continue
        inter = a.tracos.get(k, set()) & b.tracos.get(k, set())
        if inter:
            score += peso
            comuns.append(f"{k}: {sorted(inter)[0]}")
            infra |= k in INFRA
    if a.frases and b.frases:
        melhor = max(fuzz.token_set_ratio(x, y) for x in a.frases[:20] for y in b.frases[:20])
        if melhor >= params["frase_similaridade"]:
            score += PESOS["frase"]
            comuns.append("frase típica parecida")
    kit = ("nome_completo" in a.tracos.keys() & b.tracos.keys()
           and a.tracos["nome_completo"] & b.tracos["nome_completo"]
           and a.tracos["protocolo_formato"] & b.tracos["protocolo_formato"])
    une = infra or (bool(kit) and score >= params["limiar"])
    return score, comuns, une


# ---------- resultado ----------
@dataclass
class LigacaoInterna:
    a: str
    b: str
    tracos: list[str]
    confianca: str
    motivo: str


@dataclass
class Agrupamento:
    modo: str
    grupo_de: dict[str, Optional[str]]              # relato → G-xx (None = isolado)
    grupos: dict[str, list[str]]                    # G-xx → relatos
    confianca_grupo: dict[str, str]
    ligacoes: list[LigacaoInterna]
    sugestoes: list[LigacaoInterna]
    pistas: dict[str, Pistas]


def _motivo(tracos: list[str]) -> str:
    nomes = {"chave": "mesma chave Pix", "telefone": "mesmo telefone do golpista",
             "telefone_contato": "mesmo telefone de contato", "link_perfil": "mesmo link/perfil",
             "nome_completo": "mesmo nome de atendente", "protocolo_formato": "mesmo formato de protocolo",
             "primeiro_nome": "mesmo primeiro nome", "protocolo_prefixo": "mesmo começo de protocolo",
             "frase típica parecida": "frase típica parecida"}
    partes = []
    for t in tracos:
        k = t.split(":")[0]
        partes.append(nomes.get(k, k))
    return ("Ligados por " + ", ".join(dict.fromkeys(partes)) + ".") if partes else ""


def agrupar(extracoes: list[Extracao], modo: str = "completo", params: Optional[dict] = None) -> Agrupamento:
    params = params or carregar_params()
    P = {e.relato_id: pistas(e) for e in extracoes}
    ids = list(P)
    uf = UF(ids)
    ligacoes: list[LigacaoInterna] = []

    # 1) núcleos: chave ou telefone em comum
    por_valor = defaultdict(list)
    for r, p in P.items():
        for v in p.nucleo:
            por_valor[v].append(r)
    for v, rs in por_valor.items():
        for r in rs[1:]:
            uf.unir(rs[0], r)
            ligacoes.append(LigacaoInterna(rs[0], r, [v], "alta", _motivo([v.split(":")[0]])))

    nucleos = list(uf.grupos().values())
    origem_conf = {}
    sugestoes: list[LigacaoInterna] = []

    if modo == "completo":
        grandes = [m for m in nucleos if len(m) >= 2]
        soltos = [m[0] for m in nucleos if len(m) == 1]

        # 2) união de núcleos (≥2 relatos) entre si, melhor par primeiro
        mudou = True
        while mudou:
            mudou = False
            atuais = {uf.achar(m[0]) for m in grandes}
            grupos_atuais = {r: [x for x in uf.grupos()[r] if x not in soltos] for r in atuais}
            perfis = {r: perfil(ms, P) for r, ms in grupos_atuais.items()}
            melhor = None
            for ra, rb in combinations(perfis, 2):
                s, comuns, une = comparar(perfis[ra], perfis[rb], params)
                if une and (melhor is None or s > melhor[0]):
                    melhor = (s, ra, rb, comuns)
            if melhor:
                s, ra, rb, comuns = melhor
                uf.unir(ra, rb)
                ligacoes.append(LigacaoInterna(ra, rb, comuns, "media", _motivo(comuns)))
                mudou = True

        # 3) relato solto entra só no grupo com mais traços em comum
        raizes = {uf.achar(m[0]) for m in grandes}
        perfis = {r: perfil([x for x in uf.grupos()[r]], P) for r in raizes}
        restantes = []
        for s_id in soltos:
            ps = perfil([s_id], P)
            cands = []
            for r, pf in perfis.items():
                s, comuns, une = comparar(ps, pf, params)
                if une:
                    cands.append((s, r, comuns))
            if cands:
                cands.sort(key=lambda c: -c[0])
                s, r, comuns = cands[0]
                ligacoes.append(LigacaoInterna(s_id, _representante(r, s_id, comuns, P, uf), comuns, "media", _motivo(comuns)))
                origem_conf[s_id] = "media"
                uf.unir(r, s_id)
            else:
                restantes.append(s_id)

        # 4) soltos que sobraram só se unem entre si por infraestrutura
        for a, b in combinations(restantes, 2):
            s, comuns, une = comparar(perfil([a], P), perfil([b], P), params)
            if une and any(c.split(":")[0] in INFRA for c in comuns) and uf.achar(a) != uf.achar(b):
                uf.unir(a, b)
                ligacoes.append(LigacaoInterna(a, b, comuns, "media", _motivo(comuns)))

    # numera grupos (≥2 relatos), maiores primeiro
    brutos = sorted((sorted(ms) for ms in uf.grupos().values() if len(ms) >= 2), key=lambda m: (-len(m), m[0]))
    grupos = {f"G-{i + 1:02d}": ms for i, ms in enumerate(brutos)}
    grupo_de = {r: None for r in ids}
    for g, ms in grupos.items():
        for r in ms:
            grupo_de[r] = g

    conf = {}
    for g, ms in grupos.items():
        conf[g] = "media" if any(l.confianca == "media" and grupo_de.get(l.a) == g for l in ligacoes) else "alta"

    # sugestões (baixa): grupos/soltos diferentes com traço fraco ou mesmo roteiro
    if modo == "completo":
        chaves = list(grupos) + [r for r in ids if grupo_de[r] is None]
        perfis = {c: perfil(grupos.get(c, [c]), P) for c in chaves}
        for ca, cb in combinations(chaves, 2):
            if ca.startswith("R-") and cb.startswith("R-"):
                continue
            s, comuns, une = comparar(perfis[ca], perfis[cb], params)
            if not une and s >= 0.4:
                sugestoes.append(LigacaoInterna(ca, cb, comuns, "baixa", "Sugestão para revisão: " + _motivo(comuns).lower()))

    return Agrupamento(modo, grupo_de, grupos, conf, ligacoes, sugestoes, P)


def _representante(raiz, s_id, comuns, P, uf) -> str:
    """Relato do grupo que divide o traço com o solto (para a aresta do grafo)."""
    membros = uf.grupos()[raiz]
    alvo = P[s_id].tracos
    for m in membros:
        if any(P[m].tracos.get(k, set()) & alvo.get(k, set()) for k in PESOS):
            return m
    return raiz


def ligar_relato_novo(e: Extracao, ag: Agrupamento, params: Optional[dict] = None) -> dict:
    """Liga um relato novo a um grupo existente: chave/telefone → traços → caso novo."""
    params = params or carregar_params()
    p = pistas(e)
    P = {**ag.pistas, p.relato_id: p}
    # 1) chave ou telefone em comum
    for g, ms in ag.grupos.items():
        for m in ms:
            inter = p.nucleo & ag.pistas[m].nucleo
            if inter:
                v = sorted(inter)[0]
                return dict(grupo_id=g, confianca="alta", tracos=[v], motivo=f"{_motivo([v.split(':')[0]])[:-1]} ({v.split(':', 1)[1]}) do grupo {g}.")
    # 2) traços
    ps = perfil([p.relato_id], P)
    cands = []
    for g, ms in ag.grupos.items():
        s, comuns, une = comparar(ps, perfil(ms, P), params)
        if une:
            cands.append((s, g, comuns))
    if cands:
        cands.sort(key=lambda c: -c[0])
        s, g, comuns = cands[0]
        return dict(grupo_id=g, confianca="media", tracos=comuns, motivo=f"{_motivo(comuns)[:-1]} do grupo {g}.")
    return dict(grupo_id=None, confianca=None, tracos=[], motivo="Nenhum grupo: caso novo.")
