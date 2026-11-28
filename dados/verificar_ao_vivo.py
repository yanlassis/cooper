"""Confere os relatos do teste ao vivo (dados/ao_vivo.json) contra o agrupamento.

    .venv/bin/python -m dados.verificar_ao_vivo [--extrator regex|llm]
O grupo devolvido é traduzido para a quadrilha majoritária dele no gabarito.
"esperado": null → tem de dar "nenhum grupo, caso novo".
"""
import argparse
import json
from collections import Counter
from pathlib import Path

from backend.app import servico

AQUI = Path(__file__).parent


def extrator(nome: str):
    if nome == "regex":
        from backend.app.regex_base import extrair
        return extrair
    from backend.app.extracao import extrair_um  # P2: extração com LLM de um texto
    return extrair_um


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--extrator", default="regex")
    ex = extrator(ap.parse_args().extrator)
    gab = {f["id"]: f["quadrilha"] for f in json.loads((AQUI / "gabarito.json").read_text(encoding="utf-8"))["relatos"]}
    ag = servico._ag("completo")
    quad = {g: Counter(gab[m] for m in ms).most_common(1)[0][0] for g, ms in ag.grupos.items()}
    acertos = 0
    for c in json.loads((AQUI / "ao_vivo.json").read_text(encoding="utf-8")):
        r = servico.ligar_novo(ex(c["id"], c["texto"]))
        obtido = quad.get(r["grupo_id"]) if r["grupo_id"] else None
        ok = obtido == c["esperado"]
        acertos += ok
        print(f"{'OK ' if ok else 'ERRO'} {c['id']} {c['rotulo']}: {r['grupo_id'] or 'caso novo'} "
              f"(quadrilha {obtido}, esperado {c['esperado']}) [{r['confianca']}] {r['motivo']}")
    print(f"{acertos}/{len(json.loads((AQUI / 'ao_vivo.json').read_text(encoding="utf-8")))} certos")
