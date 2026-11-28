"""Normalização por código: a mesma pista em grafias diferentes vira um valor só."""
from __future__ import annotations

import re
from typing import Optional

from unidecode import unidecode

RE_EMAIL = re.compile(r"^[\w.+-]+@[\w-]+(\.[\w-]+)+$")
RE_ALEATORIA = re.compile(r"^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$", re.I)


def digitos(s: str) -> str:
    return re.sub(r"\D", "", s or "")


def telefone(s: Optional[str]) -> Optional[str]:
    """Só dígitos, sem o 55, sem o zero de operadora. Devolve DDD + número (10 ou 11 dígitos)."""
    if not s:
        return None
    d = digitos(s)
    if d.startswith("55") and len(d) in (12, 13):
        d = d[2:]
    if d.startswith("0") and len(d) in (11, 12):
        d = d[1:]
    return d if len(d) in (10, 11) else None


def cpf(s: Optional[str]) -> Optional[str]:
    d = digitos(s or "")
    return d if len(d) == 11 else None


def cnpj(s: Optional[str]) -> Optional[str]:
    d = digitos(s or "")
    return d if len(d) == 14 else None


def chave_pix(tipo: Optional[str], valor: Optional[str]) -> Optional[str]:
    """Normaliza pelo tipo informado; se o tipo vier errado ou nulo, tenta inferir pelo formato."""
    if not valor:
        return None
    v = valor.strip()
    if RE_EMAIL.match(v.lower()):
        return "email:" + v.lower()
    if RE_ALEATORIA.match(v):
        h = v.lower().replace("-", "")
        return f"aleatoria:{h[:8]}-{h[8:12]}-{h[12:16]}-{h[16:20]}-{h[20:]}"
    d = digitos(v)
    if tipo == "cnpj" or len(d) == 14:
        return "cnpj:" + d if len(d) == 14 else None
    if tipo == "telefone" or (len(d) in (12, 13) and d.startswith("55")) or (v.strip().startswith("+")):
        t = telefone(v)
        return "telefone:" + t if t else None
    if len(d) == 11:
        # 11 dígitos é ambíguo (CPF ou celular com DDD); terceiro dígito 9 + tipo != cpf → celular
        if tipo == "cpf":
            return "cpf:" + d
        if d[2] == "9" and tipo != "cpf":
            return "telefone:" + d
        return "cpf:" + d
    t = telefone(v)
    return "telefone:" + t if t else None


def texto(s: Optional[str]) -> Optional[str]:
    """Para nomes, frases e protocolos: minúsculas, sem acento, sem pontuação, espaços únicos."""
    if not s:
        return None
    s = unidecode(s).lower()
    s = re.sub(r"[^a-z0-9/ -]", " ", s)
    return re.sub(r"\s+", " ", s).strip() or None


TITULOS = {"dra", "dr", "doutora", "doutor", "sr", "sra", "atendente", "senhor", "senhora"}


def nome(s: Optional[str]) -> Optional[str]:
    t = texto(s)
    if not t:
        return None
    partes = [p for p in t.split() if p not in TITULOS and p not in {"de", "da", "do", "dos", "das", "e"}]
    return " ".join(partes) or None


def link(s: Optional[str]) -> Optional[str]:
    """@perfil, instagram.com/perfil, www.site.com/x → forma canônica comparável."""
    if not s:
        return None
    v = s.strip().lower()
    v = re.sub(r"^https?://", "", v)
    v = re.sub(r"^www\.", "", v)
    v = v.rstrip("/")
    m = re.match(r"^(?:instagram\.com/|@)([\w.]+)", v)
    if m:
        return "perfil:" + m.group(1).strip(".")
    dominio = v.split("/")[0]
    return "site:" + dominio


def links(s: Optional[str]) -> list[str]:
    """Um campo pode trazer vários links ("@perfil, site.com.br" ou "@perfil e site.com"): normaliza cada um."""
    if not s:
        return []
    partes = re.split(r"\s*(?:,|;|\s+e\s+|\s+ou\s+|\s+/\s+)\s*", s.strip())
    out = []
    for p in partes:
        n = link(p)
        if n and n not in out:
            out.append(n)
    return out


def protocolo_formato(s: Optional[str]) -> Optional[str]:
    """SEG-482913 → 'SEG-NNNNNN'; 2026/123456 → 'NNNN/NNNNNN'. Mesmo formato = traço de kit (0,5)."""
    if not s:
        return None
    v = s.strip().upper()
    return re.sub(r"\d", "N", v)


def protocolo_prefixo(s: Optional[str]) -> Optional[str]:
    if not s:
        return None
    m = re.match(r"^([A-Z]+|\d{4})", s.strip().upper())
    return m.group(1) if m else None
