"""
Transforma o texto colado do WhatsApp nos arquivos JSON do teste.

Uso (da raiz do repositório):
    python dados/teste_mao/converter.py relatos relatos.txt    -> relatos_mao.json
    python dados/teste_mao/converter.py gabarito gabarito.txt  -> gabarito.json

relatos.txt: cada relato começa com uma linha "### 01" (o número do relato).
gabarito.txt: uma linha por relato, "01 A" ou "02 isolado".

Linhas do tipo "[10:32, 28/11/2026] Fulano:" (cabeçalho de mensagem do WhatsApp) são removidas.
O texto do relato NÃO é corrigido: erros e gírias ficam como estão.
"""

import json
import re
import sys
from pathlib import Path

PASTA = Path(__file__).resolve().parent

# "[10:32, 28/11/2026] Nome: " ou "28/11/2026 10:32 - Nome: "
RE_ZAP = re.compile(r"^\s*(\[\d{1,2}:\d{2}(?::\d{2})?, \d{1,2}/\d{1,2}/\d{2,4}\]|\d{1,2}/\d{1,2}/\d{2,4},? \d{1,2}:\d{2} -)\s*[^:]{1,40}:\s?")
RE_CAB = re.compile(r"^\s*#{2,}\s*(\d{1,2})\s*$")


def limpar_zap(linha):
    return RE_ZAP.sub("", linha)


def relatos(txt):
    blocos, atual = {}, None
    for linha in txt.splitlines():
        linha = limpar_zap(linha)
        m = RE_CAB.match(linha)
        if m:
            atual = m.group(1).zfill(2)
            if atual in blocos:
                sys.exit(f"Relato {atual} aparece duas vezes.")
            blocos[atual] = []
        elif atual:
            blocos[atual].append(linha)
    if not blocos:
        sys.exit('Nenhum relato achado. Cada relato precisa começar com uma linha "### 01".')
    saida = [{"id": i, "texto": "\n".join(l).strip()} for i, l in sorted(blocos.items())]
    for r in saida:
        if not r["texto"]:
            print(f"aviso: relato {r['id']} está vazio")
    return saida, "relatos_mao.json"


def gabarito(txt):
    out = {}
    for linha in txt.splitlines():
        linha = limpar_zap(linha).strip()
        m = re.match(r"^(\d{1,2})\s*[-:=]?\s*(\S+)$", linha)
        if m:
            out[m.group(1).zfill(2)] = m.group(2).strip()
    if not out:
        sys.exit('Nenhuma linha de gabarito achada. Formato: "01 A" ou "02 isolado".')
    return dict(sorted(out.items())), "gabarito.json"


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # acentos no terminal do Windows
    if len(sys.argv) != 3 or sys.argv[1] not in ("relatos", "gabarito"):
        sys.exit(__doc__)
    txt = Path(sys.argv[2]).read_text(encoding="utf-8")
    dados, nome = (relatos if sys.argv[1] == "relatos" else gabarito)(txt)
    with open(PASTA / nome, "w", encoding="utf-8") as f:
        json.dump(dados, f, ensure_ascii=False, indent=2)
    print(f"{len(dados)} itens salvos em {PASTA / nome}")


if __name__ == "__main__":
    main()
