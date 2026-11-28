"""Reescreve os FATOS do gabarito como relato de vítima. O LLM não decide nada: só escreve.

    .venv/bin/python -m dados.reescrever [--limite N] [--workers 4]
Saída: dados/relatos.json. Cache por hash(fatos + versão do prompt) em cache/reescrita/.
Cada texto é conferido por código: toda pista sorteada tem de aparecer literalmente.
Se faltar, tenta de novo uma vez; depois completa com uma frase-modelo (marcado "completado").
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import random
import re
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from dotenv import load_dotenv

RAIZ = Path(__file__).resolve().parents[1]
load_dotenv(RAIZ / ".env")
CACHE = RAIZ / "cache" / "reescrita"
CACHE.mkdir(parents=True, exist_ok=True)
VERSAO_PROMPT = "r1"
LOTE = 10

ROTEIROS = {
    "falsa_central": "falsa central de atendimento do banco (ligação dizendo que a conta foi invadida)",
    "falso_parente": "golpista se passa por filho/parente no WhatsApp com número novo e pede Pix",
    "loja_falsa": "loja falsa no Instagram com promoção de Black Friday; pagou e o produto nunca chegou",
    "falso_investimento": "promessa de investimento com retorno alto",
    "falso_emprego": "falsa vaga de emprego que cobra taxa de cadastro",
    "falso_boleto": "boleto ou cobrança falsa de conta de consumo",
    "falso_aluguel": "anúncio falso de aluguel de temporada com sinal via Pix",
    "falso_leilao": "site falso de leilão de veículo",
}

PROMPT = """Você escreve relatos de vítimas de golpe no Pix, em português do Brasil, como se a própria vítima
estivesse registrando uma contestação no banco ou um boletim de ocorrência. Dados fictícios, para teste.

Para cada caso do JSON abaixo, escreva UM relato em primeira pessoa, de {min} a {max} caracteres, com o tom
de uma pessoa comum (às vezes nervosa, às vezes desorganizada, pode ter erros leves de digitação).
Varie MUITO o estilo entre os relatos: ordem dos fatos, tamanho, formalidade, começo do texto.

Regras obrigatórias:
1. Copie LITERALMENTE, caractere por caractere, cada valor em "copiar_literal" (chaves Pix, telefones,
   nomes, protocolos, links, frases). Não reformate número, não corrija grafia.
2. Não invente nenhuma outra chave Pix, telefone, link, protocolo ou nome de atendente.
3. O banco de destino é o banco da conta que recebeu o Pix: cite-o perto de "conta", "chave" ou "titular".
   Se o golpista disse representar um banco, esse é o banco da vítima, não o de destino.
4. "telefone_visor" é o número que apareceu na tela durante a ligação; "telefone_whatsapp" é o número que
   mandou mensagem; "telefone_contato" é o número que o golpista passou para a vítima ligar ou chamar.
5. Inclua o valor, a data aproximada e a cidade de forma natural.

Responda só o JSON no esquema pedido, com o mesmo "id" de cada caso.

Casos:
{casos}
"""

ESQUEMA = {
    "type": "object",
    "properties": {"relatos": {"type": "array", "items": {
        "type": "object", "properties": {"id": {"type": "string"}, "texto": {"type": "string"}},
        "required": ["id", "texto"]}}},
    "required": ["relatos"],
}


def literais(f: dict) -> dict:
    t = f["tracos"]
    out = {}
    for i, tr in enumerate(f["transferencias"]):
        if tr["chave"]:
            out[f"chave_pix_{i + 1}"] = tr["chave"]
        out[f"titular_{i + 1}"] = tr["recebedor"]
    for k in ("nome_atendente", "protocolo", "link_perfil", "telefone_contato", "frase_tipica"):
        if t.get(k):
            out[k] = t[k]
    if f.get("telefone_golpista"):
        out["telefone_whatsapp"] = f["telefone_golpista"]
    if f.get("telefone_visor"):
        out["telefone_visor"] = f["telefone_visor"]
    return out


def caso(f: dict) -> dict:
    return {
        "id": f["id"],
        "roteiro": ROTEIROS[f["roteiro_tipo"]],
        "canal": f["canal"],
        "data": f["data"],
        "cidade": f"{f['municipio']}/{f['uf']}",
        "idade_vitima": f["idade_vitima"],
        "banco_da_vitima": f["banco_vitima"],
        "transferencias": [{"valor": tr["valor"], "banco_destino": tr["banco_destino"]} for tr in f["transferencias"]],
        "sem_chave": f["transferencias"][0]["chave"] is None,
        "copiar_literal": literais(f),
    }


def faltando(f: dict, texto: str) -> list[str]:
    baixo = texto.lower()
    return [v for v in literais(f).values() if v.lower() not in baixo]


def completar(f: dict, texto: str, falt: list[str]) -> str:
    lit = literais(f)
    partes = []
    for k, v in lit.items():
        if v not in falt:
            continue
        if k.startswith("chave_pix"):
            partes.append(f"A chave Pix era {v}.")
        elif k.startswith("titular"):
            partes.append(f"O titular aparecia como {v}.")
        elif k == "telefone_contato":
            partes.append(f"Ele passou o número {v} para contato.")
        elif k == "telefone_whatsapp":
            partes.append(f"As mensagens vinham do {v}.")
        elif k == "telefone_visor":
            partes.append(f"Na tela apareceu o número {v}.")
        elif k == "nome_atendente":
            partes.append(f"Disse que se chamava {v}.")
        elif k == "protocolo":
            partes.append(f"Me deu o protocolo {v}.")
        elif k == "link_perfil":
            partes.append(f"O endereço era {v}.")
        elif k == "frase_tipica":
            partes.append(f'Ele repetia: "{v}".')
    return (texto.rstrip() + " " + " ".join(partes)).strip()


# ---------- LLM ----------
def _gemini(prompt: str) -> dict:
    from google import genai
    from google.genai import errors, types
    cli = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
    modelo = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
    for tentativa in range(6):
        try:
            r = cli.models.generate_content(model=modelo, contents=prompt, config=types.GenerateContentConfig(
                response_mime_type="application/json", response_json_schema=ESQUEMA, temperature=1.0))
            return json.loads(r.text)
        except errors.APIError as e:
            msg = str(e)
            if e.code == 429 and "per day" in msg.lower():
                raise RuntimeError("cota diária do Gemini acabou") from e
            if e.code in (429, 500, 503) and tentativa < 5:
                m = re.search(r"retry in ([\d.]+)s|'retryDelay': '(\d+)s'", msg)
                espera = float(next(g for g in m.groups() if g)) if m else 2 ** tentativa + random.random()
                time.sleep(min(espera, 30))
                continue
            raise


def _anthropic(prompt: str) -> dict:
    import anthropic
    cli = anthropic.Anthropic()
    r = cli.messages.create(model="claude-haiku-5-5", max_tokens=16000,
                            tools=[{"name": "responder", "description": "Devolve os relatos",
                                    "input_schema": ESQUEMA}],
                            tool_choice={"type": "tool", "name": "responder"},
                            messages=[{"role": "user", "content": prompt}])
    return next(b.input for b in r.content if b.type == "tool_use")


def chamar_llm(prompt: str) -> dict:
    if os.environ.get("S1_LLM", "gemini") == "anthropic":
        return _anthropic(prompt)
    try:
        return _gemini(prompt)
    except Exception:
        if os.environ.get("ANTHROPIC_API_KEY"):
            return _anthropic(prompt)
        raise


# ---------- cache ----------
def chave_cache(f: dict) -> str:
    return hashlib.sha256(json.dumps([VERSAO_PROMPT, caso(f)], sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:20]


def ler_cache(f):
    p = CACHE / f"{chave_cache(f)}.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def gravar_cache(f, reg):
    (CACHE / f"{chave_cache(f)}.json").write_text(json.dumps(reg, ensure_ascii=False))


def reescrever_lote(lote: list[dict], rng: random.Random) -> None:
    pend = [f for f in lote if ler_cache(f) is None]
    for tentativa in range(2):
        if not pend:
            return
        tam_min, tam_max = 300, 1500
        prompt = PROMPT.format(min=tam_min, max=tam_max, casos=json.dumps([caso(f) for f in pend], ensure_ascii=False, indent=1))
        try:
            resp = chamar_llm(prompt)
        except Exception as e:
            print("  erro no lote:", str(e)[:120])
            continue
        por_id = {r["id"]: r["texto"] for r in resp.get("relatos", []) if r.get("id") and r.get("texto")}
        seguir = []
        for f in pend:
            tx = por_id.get(f["id"])
            if not tx:
                seguir.append(f)
                continue
            falt = faltando(f, tx)
            if falt and tentativa == 0:
                seguir.append(f)
                continue
            status = "ok"
            if falt:
                tx, status = completar(f, tx, falt), "completado"
            gravar_cache(f, {"id": f["id"], "texto": tx, "status": status})
        pend = seguir
    for f in pend:  # LLM falhou duas vezes: texto-modelo, marcado
        gravar_cache(f, {"id": f["id"], "texto": completar(f, texto_modelo(f), list(literais(f).values())),
                         "status": "modelo"})


def texto_modelo(f: dict) -> str:
    tr = f["transferencias"][0]
    return (f"Moro em {f['municipio']}/{f['uf']}. No dia {f['data']} caí num golpe ({ROTEIROS[f['roteiro_tipo']]}). "
            f"Fiz um Pix de R$ {f['valor']:.2f} para uma conta no {tr['banco_destino']}.")


def montar(fatos: list[dict]) -> list[dict]:
    from dados.oraculo import relato
    out = []
    for f in fatos:
        c = ler_cache(f)
        if c:
            out.append({**relato(f, c["texto"]).model_dump(), "status_texto": c["status"]})
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--limite", type=int, default=None)
    ap.add_argument("--workers", type=int, default=3)
    a = ap.parse_args()
    gab = json.loads((RAIZ / "dados" / "gabarito.json").read_text(encoding="utf-8"))
    fatos = gab["relatos"][: a.limite] if a.limite else gab["relatos"]
    lotes = [fatos[i:i + LOTE] for i in range(0, len(fatos), LOTE)]
    t0 = time.time()
    feitos = 0

    def rodar(lote):
        reescrever_lote(lote, random.Random(lote[0]["id"]))
        return len(lote)

    with ThreadPoolExecutor(a.workers) as ex:
        for n in ex.map(rodar, lotes):
            feitos += n
            print(f"  {feitos}/{len(fatos)} ({time.time() - t0:.0f}s)", flush=True)
    rel = montar(gab["relatos"])
    (RAIZ / "dados" / "relatos.json").write_text(json.dumps(rel, ensure_ascii=False, indent=1))
    from collections import Counter
    print("relatos.json:", len(rel), Counter(r["status_texto"] for r in rel))
