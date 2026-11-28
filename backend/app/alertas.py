"""Alerta de possível laranja: chave Pix que recebe de muitas vítimas em poucos dias.

Só aponta, nunca acusa: o status é "laranja_provavel" e quem decide bloqueio é o analista.
Telefone não entra (é infraestrutura da quadrilha, não conta que recebe).
"""
from __future__ import annotations

from collections import defaultdict
from datetime import date
from typing import Optional

MIN_VITIMAS = 3
JANELA_DIAS = 7


def laranjas_provaveis(pistas: dict, relatos: dict, min_vitimas: int = MIN_VITIMAS,
                       janela: int = JANELA_DIAS) -> dict[str, dict]:
    """chave normalizada → {vitimas, janela: [ini, fim], relatos, motivo} para as que passam a regra."""
    por = defaultdict(list)
    for r, p in pistas.items():
        for v in p.nucleo:
            if not v.startswith("telefone:"):
                por[v].append(r)
    out = {}
    for v, rs in por.items():
        datados = sorted((date.fromisoformat(relatos[r].data), r) for r in set(rs)
                         if r in relatos and relatos[r].data)
        melhor: Optional[tuple] = None
        for i in range(len(datados)):
            j = i
            while j + 1 < len(datados) and (datados[j + 1][0] - datados[i][0]).days < janela:
                j += 1
            n = j - i + 1
            if n >= min_vitimas and (melhor is None or n > melhor[0]):
                melhor = (n, datados[i][0], datados[j][0], [r for _, r in datados[i:j + 1]])
        if melhor:
            n, ini, fim, quais = melhor
            dias = (fim - ini).days + 1
            out[v] = {"vitimas": n, "janela": [ini.isoformat(), fim.isoformat()], "relatos": sorted(quais),
                      "motivo": f"Recebeu de {n} vítimas em {dias} dia{'s' if dias > 1 else ''} "
                                f"({ini:%d/%m} a {fim:%d/%m}). Possível laranja: revisar antes de qualquer bloqueio."}
    return out
