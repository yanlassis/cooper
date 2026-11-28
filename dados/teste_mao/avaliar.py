"""
Mede o teste dos relatos escritos à mão: LLM x busca sem IA, contra o gabarito.

Uso (da raiz do repositório):
    python dados/teste_mao/avaliar.py relatos_mao.json gabarito.json grupos_llm.json [grupos_llm_2.json ...]

Os nomes de arquivo são procurados nesta pasta (dados/teste_mao/) se não existirem no caminho dado.

Compara, para cada método:
  - Sem IA, só chave: regex do repo + ligação só por chave Pix/telefone (como o banco faz hoje).
  - Sem IA, chave + traços: regex do repo + as MESMAS regras de ligação do produto (backend/app/ligar.py).
  - LLM: os grupos que o Gemini devolveu (um arquivo por rodada).

Como conta: olha cada PAR de relatos.
  - Ligação certa: o par está junto na resposta e no gabarito.
  - Ligação errada: o par está junto na resposta, mas o gabarito diz que não.
  - Total de ligações certas possíveis: soma de n x (n - 1) / 2 para cada quadrilha
    de n relatos no gabarito (o script calcula e mostra no cabeçalho).
  - Isolado como caso novo: relato isolado no gabarito que ficou sozinho na resposta.
  - Quadrilha inteira: todos os relatos dela num grupo só, sem nenhum relato de fora.
"""

import json
import sys
from collections import Counter
from itertools import combinations
from pathlib import Path

PASTA = Path(__file__).resolve().parent
RAIZ = PASTA.parents[1]
sys.path.insert(0, str(RAIZ))  # para importar backend.app

SOZINHO = {"caso_novo", "isolado", "", None}


def achar(nome):
    p = Path(nome)
    if p.exists():
        return p
    if (PASTA / nome).exists():
        return PASTA / nome
    sys.exit(f"Arquivo não encontrado: {nome}")


def ler(nome):
    with open(achar(nome), encoding="utf-8") as f:
        return json.load(f)


def norm_id(i):
    i = str(i).strip()
    return i.zfill(2) if i.isdigit() else i


def rotulos(mapa, ids, prefixo):
    """Cada relato vira um rótulo; 'caso_novo'/'isolado' vira um rótulo único (fica sozinho)."""
    m = {norm_id(k): v for k, v in mapa.items()}
    out = {}
    for i in ids:
        v = m.get(i)
        out[i] = f"{prefixo}sozinho:{i}" if (v is None or str(v).strip().lower() in SOZINHO) else str(v)
    return out


def medir(pred, verdade):
    ids = sorted(verdade)
    certas = erradas = possiveis = 0
    for a, b in combinations(ids, 2):
        junto_p = pred[a] == pred[b]
        junto_v = verdade[a] == verdade[b]
        possiveis += junto_v
        certas += junto_p and junto_v
        erradas += junto_p and not junto_v

    tam = Counter(pred.values())
    isolados = [i for i in ids if verdade[i].startswith("gab_sozinho:")]
    isolados_ok = sum(1 for i in isolados if tam[pred[i]] == 1)

    quadrilhas = sorted({v for v in verdade.values() if not v.startswith("gab_sozinho:")})
    inteiras = 0
    for q in quadrilhas:
        membros = {i for i in ids if verdade[i] == q}
        grupos = {pred[i] for i in membros}
        if len(grupos) == 1 and {i for i in ids if pred[i] in grupos} == membros:
            inteiras += 1

    return dict(certas=certas, possiveis=possiveis, erradas=erradas,
                isolados_ok=isolados_ok, isolados=len(isolados),
                inteiras=inteiras, quadrilhas=len(quadrilhas))


def grupos_regex(relatos, modo):
    from backend.app.ligar import agrupar
    from backend.app.regex_base import extrair
    ex = [extrair(r["id"], r["texto"]) for r in relatos]
    ag = agrupar(ex, modo)
    return {r: (g or "caso_novo") for r, g in ag.grupo_de.items()}


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # acentos no terminal do Windows
    if len(sys.argv) < 4:
        sys.exit(__doc__)
    relatos = [{"id": norm_id(r["id"]), "texto": r["texto"]} for r in ler(sys.argv[1])]
    ids = sorted(r["id"] for r in relatos)
    gab = {norm_id(k): v for k, v in ler(sys.argv[2]).items()}

    faltam = set(ids) ^ set(gab)
    if faltam:
        sys.exit(f"Relatos e gabarito não batem. Ids só de um lado: {sorted(faltam)}")
    verdade = rotulos(gab, ids, "gab_")

    metodos = [
        ("Sem IA, só chave", rotulos(grupos_regex(relatos, "chave"), ids, "rx1_")),
        ("Sem IA, chave + traços", rotulos(grupos_regex(relatos, "completo"), ids, "rx2_")),
    ]
    for n, arq in enumerate(sys.argv[3:], start=1):
        nome = "LLM" if len(sys.argv) == 4 else f"LLM rodada {n}"
        metodos.append((nome, rotulos(ler(arq), ids, f"llm{n}_")))

    r0 = medir(verdade, verdade)
    print(f"\n{len(ids)} relatos | {r0['quadrilhas']} quadrilhas | {r0['isolados']} isolados | "
          f"{r0['possiveis']} ligações certas possíveis\n")
    cab = f"{'Método':26s} {'Lig. certas':>12s} {'Lig. erradas':>13s} {'Isolados ok':>12s} {'Quadr. inteiras':>16s}"
    print(cab)
    print("-" * len(cab))
    resultados = {}
    for nome, pred in metodos:
        m = medir(pred, verdade)
        resultados[nome] = m
        print(f"{nome:26s} {m['certas']:>5d} de {m['possiveis']:<4d} {m['erradas']:>13d} "
              f"{m['isolados_ok']:>6d} de {m['isolados']:<3d} {m['inteiras']:>9d} de {m['quadrilhas']:<3d}")

    # detalhe das ligações erradas do LLM (para explicar no pitch)
    for nome, pred in metodos[2:]:
        erradas = [(a, b) for a, b in combinations(ids, 2)
                   if pred[a] == pred[b] and verdade[a] != verdade[b]]
        if erradas:
            print(f"\n{nome}: ligações erradas -> " + ", ".join(f"{a}-{b}" for a, b in erradas))

    with open(PASTA / "resultado.json", "w", encoding="utf-8") as f:
        json.dump(resultados, f, ensure_ascii=False, indent=2)
    print(f"\nsalvo: {PASTA / 'resultado.json'}")


if __name__ == "__main__":
    main()
