"""Linha de base SEM IA: extrai pistas só com regex, para comparar com o LLM.

Pega o que tem formato (chaves, telefones, links, @perfis, protocolos). Não sabe o papel de
cada telefone (visor × contato × chave), nem reconhece nome de atendente ou frase escrita
de formas diferentes: é exatamente o que o LLM resolve.

    .venv/bin/python -m backend.app.metricas --fonte regex
"""
from __future__ import annotations

import re

from .contrato import Assinatura, Campo, ChavePix, Extracao

RE_EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
RE_UUID = re.compile(r"\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b")
RE_CNPJ = re.compile(r"\b\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2}\b")
RE_CPF = re.compile(r"\b\d{3}\.\d{3}\.\d{3}-\d{2}\b")
RE_TEL = re.compile(r"(?:\+55\s?)?\(?\b\d{2}\)?\s?9\s?\d{4}[\s-]?\d{4}\b")
RE_PERFIL = re.compile(r"(?<![\w.])@[a-zA-Z][\w.]{2,}")
RE_URL = re.compile(r"\b(?:https?://)?(?:www\.)?[a-z0-9-]+\.(?:com|net|org)(?:\.br)?(?:/[\w./-]*[\w/])?", re.I)
RE_PROTO = re.compile(r"protocolo\D{0,15}([A-Z]{2,5}-\d{4,8}|\d{4}/\d{4,8})", re.I)


def _c(v):
    return Campo(valor=v, evidencia=v)


def extrair(relato_id: str, texto: str) -> Extracao:
    t = texto or ""
    chaves, usados = [], set()
    for m in RE_EMAIL.finditer(t):
        chaves.append(ChavePix(tipo="email", valor=m.group(0).rstrip("."), evidencia=m.group(0)))
        usados.add(m.span())
    for m in RE_UUID.finditer(t):
        chaves.append(ChavePix(tipo="aleatoria", valor=m.group(0), evidencia=m.group(0)))
    for m in RE_CNPJ.finditer(t):
        if "/" in m.group(0) or len(re.sub(r"\D", "", m.group(0))) == 14:
            chaves.append(ChavePix(tipo="cnpj", valor=m.group(0), evidencia=m.group(0)))
    for m in RE_CPF.finditer(t):
        chaves.append(ChavePix(tipo="cpf", valor=m.group(0), evidencia=m.group(0)))
    # sem saber o papel: todo telefone vira "telefone do golpista" (inclui o do visor e o de contato)
    tels = [_c(m.group(0)) for m in RE_TEL.finditer(t)]
    emails = {c.valor.lower() for c in chaves if c.tipo == "email"}
    perfis = [m.group(0) for m in RE_PERFIL.finditer(t) if not any(m.group(0)[1:].lower() in e for e in emails)]
    urls = [m.group(0) for m in RE_URL.finditer(t) if "@" not in t[max(0, m.start() - 1):m.start()]
            and not any(m.group(0).lower() in e for e in emails)]
    link = (perfis + urls)[:1]
    proto = RE_PROTO.search(t)
    return Extracao(
        relato_id=relato_id,
        chaves_pix=chaves or None,
        telefones_golpista=tels or None,
        assinatura=Assinatura(link_perfil=_c(link[0]) if link else None,
                              protocolo=_c(proto.group(1)) if proto else None),
    )
