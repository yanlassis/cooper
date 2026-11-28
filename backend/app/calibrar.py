"""Calibra os parâmetros da ligação SÓ nos 80% de treino e salva em dados/calibracao.json.

A API só lê o arquivo (não calibra ao subir).
    .venv/bin/python -m backend.app.calibrar [--fonte oraculo|cache]
"""
import argparse
import json
from datetime import datetime
from itertools import product

from .ligar import ARQ_CALIBRACAO, PARAMS_PADRAO
from .metricas import calcular

GRADE = {"limiar": [1.0, 1.2, 1.4], "frase_similaridade": [80, 85, 90]}

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--fonte", default="oraculo")
    fonte = ap.parse_args().fonte
    melhor = None
    for valores in product(*GRADE.values()):
        params = {**PARAMS_PADRAO, **dict(zip(GRADE, valores))}
        m = calcular("treino", fonte, params).completo
        # F1 primeiro; empate → menos ligações falsas (o pior erro)
        chave = (m.f1, -m.ligacoes_falsas)
        print(params, f"F1={m.f1:.3f} falsas={m.ligacoes_falsas}")
        if melhor is None or chave > melhor[0]:
            melhor = (chave, params, m)
    _, params, m = melhor
    ARQ_CALIBRACAO.write_text(json.dumps({"params": params, "fonte": fonte, "conjunto": "treino",
                                          "f1_treino": m.f1, "calibrado_em": datetime.now().isoformat(timespec="seconds")},
                                         indent=1))
    print("salvo:", params)
