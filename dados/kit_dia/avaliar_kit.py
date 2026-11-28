"""Avalia o kit do dia: relatos escritos à mão → Cooper (extração LLM + ligação) × sem IA.

    .venv/bin/python -m dados.kit_dia.avaliar_kit --preparar   # extrai e agrupa, SEM abrir o lacre
    .venv/bin/python -m dados.kit_dia.avaliar_kit              # confere o lacre e mede

Passos:
 1. Lê dados/kit_dia/relatos/Kxx.txt → relatos_kit.json.
 2. Cooper: backend.app.extracao.extrair_um em cada relato (cache em cache/extracao_kit/),
    depois backend.app.ligar.agrupar(modo="completo") → grupos_cooper.json.
    Os relatos do kit são agrupados ENTRE SI (não com os 300 sintéticos).
 3. Lacre: sha256(gabarito.json) tem de bater com gabarito.sha256 (commitado antes dos relatos).
 4. Roda dados/teste_mao/avaliar.py: sem IA só chave, sem IA chave + traços, Cooper.
O gabarito nunca é lido antes do passo 3, e nunca vai para o LLM.
"""
import argparse
import hashlib
import json
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[1]
CACHE = RAIZ / "cache" / "extracao_kit"


def ler_relatos() -> list[dict]:
    rel = []
    for p in sorted((AQUI / "relatos").glob("K*.txt")):
        texto = p.read_text(encoding="utf-8").strip()
        if texto:
            rel.append({"id": p.stem.upper(), "texto": texto})
    return rel


def extrair_e_agrupar(relatos: list[dict]) -> dict:
    from backend.app.contrato import Extracao
    from backend.app.extracao import extrair_um
    from backend.app.ligar import agrupar
    CACHE.mkdir(parents=True, exist_ok=True)
    exs = []
    for r in relatos:
        h = hashlib.sha256(r["texto"].encode()).hexdigest()[:16]
        arq = CACHE / f"{r['id']}-{h}.json"
        if arq.exists():
            e = Extracao(**json.loads(arq.read_text(encoding="utf-8")))
        else:
            e = extrair_um(r["id"], r["texto"])
            if e.revisar:  # LLM falhou: não grava, para tentar de novo na próxima rodada
                print(f"  {r['id']}: extração falhou (revisar=True); rode de novo antes de abrir o lacre")
            else:
                arq.write_text(json.dumps(e.model_dump(), ensure_ascii=False, indent=1), encoding="utf-8")
        exs.append(e)
    ag = agrupar(exs, "completo")
    grupos = {r: (g or "caso_novo") for r, g in ag.grupo_de.items()}
    (AQUI / "grupos_cooper.json").write_text(json.dumps(grupos, ensure_ascii=False, indent=1), encoding="utf-8")
    motivos = [{"a": l.a, "b": l.b, "confianca": l.confianca, "motivo": l.motivo, "tracos": l.tracos}
               for l in ag.ligacoes]
    (AQUI / "ligacoes_cooper.json").write_text(json.dumps(motivos, ensure_ascii=False, indent=1), encoding="utf-8")
    return grupos


def abrir_lacre() -> dict:
    arq = AQUI / "gabarito.json"
    if not arq.exists():
        sys.exit("gabarito.json não está nesta máquina: só o computador do Yan tem o lacre.")
    esperado = (AQUI / "gabarito.sha256").read_text().split()[0]
    obtido = hashlib.sha256(arq.read_bytes()).hexdigest()
    if obtido != esperado:
        sys.exit(f"LACRE NÃO BATE: {obtido[:16]}… ≠ {esperado[:16]}…  Não avaliar.")
    print(f"Lacre conferido: sha256 {obtido[:16]}… = gabarito.sha256 do commit anterior.")
    mapa = json.loads(arq.read_text(encoding="utf-8"))["gabarito"]
    (AQUI / "gabarito_mapa.json").write_text(json.dumps(mapa, indent=1), encoding="utf-8")
    return mapa


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--preparar", action="store_true", help="só extrai e agrupa; não abre o lacre")
    a = ap.parse_args()
    relatos = ler_relatos()
    if not relatos:
        sys.exit("Nenhum relato em dados/kit_dia/relatos/Kxx.txt ainda.")
    (AQUI / "relatos_kit.json").write_text(json.dumps(relatos, ensure_ascii=False, indent=1), encoding="utf-8")
    grupos = extrair_e_agrupar(relatos)
    print(f"{len(relatos)} relatos: {', '.join(r['id'] for r in relatos)}")
    print("Grupos do Cooper:", json.dumps(grupos, ensure_ascii=False))
    if a.preparar:
        print("(--preparar: lacre fechado)")
        sys.exit(0)
    mapa = abrir_lacre()
    faltam = sorted(set(mapa) - {r["id"] for r in relatos})
    if faltam:
        print(f"Atenção: ainda faltam {faltam}. Avaliando só os que chegaram.")
        mapa = {k: v for k, v in mapa.items() if k not in faltam}
        (AQUI / "gabarito_mapa.json").write_text(json.dumps(mapa, indent=1), encoding="utf-8")
    # mesmas contas do avaliar.py do P2, sem gravar nada em dados/teste_mao/
    sys.path.insert(0, str(RAIZ / "dados" / "teste_mao"))
    from avaliar import grupos_regex, medir, norm_id, rotulos
    ids = sorted(norm_id(r["id"]) for r in relatos if r["id"] in mapa)
    rel = [r for r in relatos if r["id"] in mapa]
    verdade = rotulos(mapa, ids, "gab_")
    metodos = {
        "Sem IA, só chave": rotulos(grupos_regex(rel, "chave"), ids, "rx1_"),
        "Sem IA, chave + traços": rotulos(grupos_regex(rel, "completo"), ids, "rx2_"),
        "Cooper (LLM + ligação)": rotulos({k: v for k, v in grupos.items() if k in mapa}, ids, "cp_"),
    }
    r0 = medir(verdade, verdade)
    print(f"\n{len(ids)} relatos à mão | {r0['quadrilhas']} quadrilhas | {r0['isolados']} isolados | "
          f"{r0['possiveis']} ligações certas possíveis\n")
    print(f"{'Método':26s} {'Lig. certas':>12s} {'Lig. erradas':>13s} {'Isolados ok':>12s} {'Quadr. inteiras':>16s}")
    res = {}
    for nome, pred in metodos.items():
        m = medir(pred, verdade)
        res[nome] = m
        print(f"{nome:26s} {m['certas']:>5d} de {m['possiveis']:<4d} {m['erradas']:>13d} "
              f"{m['isolados_ok']:>6d} de {m['isolados']:<3d} {m['inteiras']:>9d} de {m['quadrilhas']:<3d}")
    (AQUI / "resultado.json").write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\nsalvo: dados/kit_dia/resultado.json")
