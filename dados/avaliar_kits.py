"""Quantos relatos de teste o catálogo de kits reconhece. Usa só dados públicos (não lê o gabarito).

    python -m dados.avaliar_kits
"""
from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

from backend.app.contrato import Extracao
from backend.app.kits import buscar_kits

RAIZ = Path(__file__).resolve().parents[1]


def main():
    split = json.loads((RAIZ / "dados" / "split.json").read_text(encoding="utf-8"))
    relatos = {r["id"]: r for r in json.loads((RAIZ / "dados" / "relatos.json").read_text(encoding="utf-8"))}
    teste = [r for r in sorted(split["teste"]) if r in relatos]
    por_kit, com_kit = Counter(), 0
    for rid in teste:
        p = RAIZ / "cache" / "extracao" / f"{rid}.json"
        ex = Extracao(**json.loads(p.read_text(encoding="utf-8"))) if p.exists() else None
        achados = buscar_kits(relatos[rid]["texto"], ex)
        com_kit += bool(achados)
        por_kit.update(k.nome for k in achados)
    print(f"Relatos de teste com algum kit reconhecido: {com_kit}/{len(teste)}")
    for nome, n in por_kit.most_common():
        print(f"  {n:3d}  {nome}")

    # Iscas: só o que é público. Os casos ao vivo marcados como "isca" no rótulo.
    vivos = json.loads((RAIZ / "dados" / "ao_vivo.json").read_text(encoding="utf-8"))
    iscas = [v for v in vivos if "isca" in v.get("rotulo", "").lower()]
    reconhecidas = [v["id"] for v in iscas if buscar_kits(v["texto"])]
    print(f"Isolados com isca (públicos, dados/ao_vivo.json): kit reconhecido em {len(reconhecidas)}/{len(iscas)} "
          f"{reconhecidas}")
    print("Iscas do conjunto de teste: dependem do gabarito, que este script não lê.")


if __name__ == "__main__":
    main()
