"""
Manda os relatos escritos à mão para o Gemini numa única chamada e salva
os grupos que ele encontrou.

Uso:
    python dados/teste_mao/rodar_gemini.py              -> 1 chamada (gasta 1 pedido da cota)
    python dados/teste_mao/rodar_gemini.py --rodadas 3  -> 3 chamadas, para ver se o resultado muda
    python dados/teste_mao/rodar_gemini.py --listar     -> só lista os modelos da sua chave (não gasta cota de geração)

Saída:
    resposta_gemini.json  -> resposta completa (traços, ligações, grupos)
    grupos_llm.json       -> só o mapa {id: grupo}, que o avaliar.py lê
    (com --rodadas N > 1, também resposta_gemini_1.json, grupos_llm_1.json, ...)

IMPORTANTE: este script NUNCA lê o gabarito.json. O Gemini só vê os relatos.
"""

import argparse
import json
import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types

PASTA = Path(__file__).resolve().parent  # dados/teste_mao/
load_dotenv(PASTA.parents[1] / ".env")  # o .env da raiz do repositório
# Mesmo modelo que o resto do repositório usa (dados/reescrever.py, .env.example).
MODELO = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

PROMPT = """Você é um analista de fraude. Abaixo há relatos de vítimas de golpe por Pix,
escritos do jeito delas, com erros.

Tarefa: descobrir quais relatos foram feitos pela MESMA quadrilha.

Regras:
1. Para cada relato, extraia os traços que identificam a quadrilha, com o
   trecho do texto que prova cada um: nome que o golpista usou, número de
   protocolo (ou formato dele), link ou domínio, telefone de contato,
   nome do titular da conta que recebeu o Pix, frases típicas.
2. Reconheça o mesmo traço escrito de formas diferentes
   (ex.: "Carlos da segurança" e "atendente Carlos Silva").
3. NÃO ligue relatos só porque o tipo de golpe é parecido (falsa central,
   falso parente etc.). Milhares de quadrilhas usam o mesmo roteiro.
   Ligue só por traços que pertencem a uma quadrilha específica.
4. A chave Pix pode ser diferente dentro da mesma quadrilha.
5. Se um relato não tiver traço forte em comum com nenhum outro,
   o grupo dele é "caso_novo".
6. Não sabemos quantas quadrilhas existem. Pode ser nenhuma.

Responda SOMENTE com este JSON:
{
  "tracos": {"<id>": [{"tipo": "...", "valor": "...", "trecho": "..."}]},
  "ligacoes": [{"a": "<id>", "b": "<id>", "motivo": "...", "confianca": "alta|media|baixa"}],
  "grupos": {"<id>": "grupo_1" | "grupo_2" | ... | "caso_novo"}
}

Relatos:
"""


def listar_modelos(cliente):
    print("Modelos disponíveis para a sua chave (filtrando 'flash-lite'):")
    for m in cliente.models.list():
        if "flash-lite" in m.name:
            print("  ", m.name)


def chamar_gemini(cliente, relatos):
    texto_relatos = json.dumps(relatos, ensure_ascii=False, indent=2)
    resposta = cliente.models.generate_content(
        model=MODELO,
        contents=PROMPT + texto_relatos,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0,  # resposta o mais repetível possível (decidido antes de ver o gabarito)
        ),
    )
    return json.loads(resposta.text)


def conferir_grupos(dados, ids):
    """Garante que todo relato tem um grupo. Relato que o Gemini esqueceu vira caso_novo (com aviso)."""
    grupos = {str(k): v for k, v in dados.get("grupos", {}).items()}
    for i in ids:
        if i not in grupos:
            print(f"  aviso: o Gemini não devolveu grupo para o relato {i}; marcado como caso_novo")
            grupos[i] = "caso_novo"
    extras = set(grupos) - set(ids)
    for i in extras:
        print(f"  aviso: o Gemini inventou o id {i}, que não existe; removido")
        del grupos[i]
    return {i: grupos[i] for i in ids}


def salvar(nome, conteudo):
    with open(PASTA / nome, "w", encoding="utf-8") as f:
        json.dump(conteudo, f, ensure_ascii=False, indent=2)
    print(f"  salvo: {nome}")


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # acentos no terminal do Windows
    parser = argparse.ArgumentParser()
    parser.add_argument("--rodadas", type=int, default=1)
    parser.add_argument("--listar", action="store_true")
    args = parser.parse_args()

    chave = os.getenv("GEMINI_API_KEY")
    if not chave:
        sys.exit("Faltou a chave: crie um arquivo .env com a linha GEMINI_API_KEY=sua_chave")
    cliente = genai.Client(api_key=chave)

    if args.listar:
        listar_modelos(cliente)
        return

    with open(PASTA / "relatos_mao.json", encoding="utf-8") as f:
        relatos = json.load(f)
    ids = [str(r["id"]) for r in relatos]
    print(f"{len(relatos)} relatos lidos. Modelo: {MODELO}. Rodadas: {args.rodadas}")

    resultados = []
    for n in range(1, args.rodadas + 1):
        print(f"\nRodada {n}: chamando o Gemini...")
        dados = chamar_gemini(cliente, relatos)
        grupos = conferir_grupos(dados, ids)
        resultados.append(grupos)

        sufixo = f"_{n}" if args.rodadas > 1 else ""
        salvar(f"resposta_gemini{sufixo}.json", dados)
        salvar(f"grupos_llm{sufixo}.json", grupos)
        if n == 1:  # a primeira rodada também vira o arquivo padrão
            if sufixo:
                salvar("resposta_gemini.json", dados)
                salvar("grupos_llm.json", grupos)

    if args.rodadas > 1:
        print("\nComparando as rodadas (quem fica junto de quem):")
        def pares(g):
            ids_ = sorted(g)
            return {(a, b) for i, a in enumerate(ids_) for b in ids_[i + 1:]
                    if g[a] == g[b] and g[a] != "caso_novo"}
        base = pares(resultados[0])
        for n, g in enumerate(resultados[1:], start=2):
            p = pares(g)
            if p == base:
                print(f"  rodada {n}: igual à rodada 1")
            else:
                print(f"  rodada {n}: DIFERENTE da rodada 1 "
                      f"(+{len(p - base)} ligações novas, -{len(base - p)} sumiram)")


if __name__ == "__main__":
    main()
