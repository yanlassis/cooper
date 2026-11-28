"""Métricas de agrupamento contra o gabarito, nos dois modos.

    .venv/bin/python -m backend.app.metricas [--conjunto teste|treino|todos] [--fonte oraculo|cache]
"""
from __future__ import annotations

import argparse
import json
from collections import Counter
from itertools import combinations
from pathlib import Path

from sklearn.metrics import adjusted_rand_score

from .contrato import Metricas, MetricasModo
from .ligar import Agrupamento, agrupar

RAIZ = Path(__file__).resolve().parents[2]


def rotulos_verdade(gab: dict, ids: list[str]) -> dict[str, str]:
    q = {f["id"]: f["quadrilha"] for f in gab["relatos"]}
    return {r: (q[r] or f"iso:{r}") for r in ids}


def avaliar(ag: Agrupamento, verdade: dict[str, str], pureza_min=0.9, cobertura_min=0.8) -> MetricasModo:
    ids = sorted(verdade)
    pred = {r: (ag.grupo_de.get(r) or f"solo:{r}") for r in ids}
    tp = fp = fn = 0
    for a, b in combinations(ids, 2):
        mesmo_p, mesmo_v = pred[a] == pred[b], verdade[a] == verdade[b]
        tp += mesmo_p and mesmo_v
        fp += mesmo_p and not mesmo_v
        fn += (not mesmo_p) and mesmo_v
    prec = tp / (tp + fp) if tp + fp else 1.0
    rev = tp / (tp + fn) if tp + fn else 1.0
    f1 = 2 * prec * rev / (prec + rev) if prec + rev else 0.0
    ari = adjusted_rand_score([verdade[r] for r in ids], [pred[r] for r in ids])

    quadrilhas = sorted({v for v in verdade.values() if not v.startswith("iso:")})
    tam_q = Counter(verdade[r] for r in ids)
    clusters = Counter(pred[r] for r in ids)
    recuperadas = 0
    for q in quadrilhas:
        for c, n in clusters.items():
            dentro = sum(1 for r in ids if pred[r] == c and verdade[r] == q)
            if dentro / n >= pureza_min and dentro / tam_q[q] >= cobertura_min:
                recuperadas += 1
                break
    isolados = [r for r in ids if verdade[r].startswith("iso:")]
    sozinhos = sum(1 for r in isolados if clusters[pred[r]] == 1)
    return MetricasModo(precisao=round(prec, 3), revocacao=round(rev, 3), f1=round(f1, 3), ari=round(ari, 3),
                        quadrilhas_recuperadas=recuperadas, quadrilhas_total=len(quadrilhas),
                        ligacoes_falsas=fp, isolados_sozinhos=sozinhos, isolados_total=len(isolados))


def carregar_extracoes(fonte: str, ids: list[str]):
    if fonte == "oraculo":
        from dados.oraculo import carregar_gabarito, extracao
        gab = carregar_gabarito()
        por_id = {f["id"]: f for f in gab["relatos"]}
        return [extracao(por_id[r]) for r in ids]
    if fonte == "regex":
        from .regex_base import extrair
        rel = {r["id"]: r["texto"] for r in json.loads((RAIZ / "dados" / "relatos.json").read_text(encoding="utf-8"))}
        return [extrair(r, rel[r]) for r in ids]
    from .servico import extracoes_do_cache  # extração real do LLM (cache/extracao/)
    return extracoes_do_cache(ids)


def calcular(conjunto: str = "teste", fonte: str = "oraculo", params=None) -> Metricas:
    gab = json.loads((RAIZ / "dados" / "gabarito.json").read_text(encoding="utf-8"))
    split = json.loads((RAIZ / "dados" / "split.json").read_text(encoding="utf-8"))
    ids = split[conjunto] if conjunto in split else [f["id"] for f in gab["relatos"]]
    ex = carregar_extracoes(fonte, ids)
    verdade = rotulos_verdade(gab, ids)
    return Metricas(conjunto=f"{conjunto} ({len(ids)} relatos, fonte {fonte})", n_relatos=len(ids),
                    chave=avaliar(agrupar(ex, "chave", params), verdade),
                    completo=avaliar(agrupar(ex, "completo", params), verdade))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--conjunto", default="teste")
    ap.add_argument("--fonte", default="oraculo")
    a = ap.parse_args()
    m = calcular(a.conjunto, a.fonte)
    print(m.conjunto)
    for modo in ("chave", "completo"):
        x = getattr(m, modo)
        print(f"  {modo:9s} P={x.precisao:.2f} R={x.revocacao:.2f} F1={x.f1:.2f} ARI={x.ari:.2f} "
              f"quadrilhas={x.quadrilhas_recuperadas}/{x.quadrilhas_total} falsas={x.ligacoes_falsas} "
              f"isolados_sozinhos={x.isolados_sozinhos}/{x.isolados_total}")
