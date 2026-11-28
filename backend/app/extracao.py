"""Extração com LLM: relato em texto livre -> Extracao (contrato.py), cada campo com o trecho de prova.

    python -m backend.app.extracao            # extrai os relatos que faltam em cache/extracao/
    python -m backend.app.extracao --refazer  # refaz todos

Lê só `id` e `texto` de dados/relatos.json. NUNCA lê dados/gabarito.json.
Gemini (GEMINI_MODEL) com retentativa em 429/500/503; reserva Claude Haiku se houver ANTHROPIC_API_KEY.
"""
from __future__ import annotations

import argparse
import json
import os
import random
import re
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from dotenv import load_dotenv

from .contrato import Extracao

RAIZ = Path(__file__).resolve().parents[2]
load_dotenv(RAIZ / ".env")
CACHE = RAIZ / "cache" / "extracao"
LOTE = 10

ROTEIROS = ("falsa_central", "falso_parente", "loja_falsa", "falso_investimento", "falso_leilao",
            "falso_boleto", "falso_aluguel", "falso_emprego", "outro")


def _esquema() -> dict:
    """Esquema de uma lista de Extracao, para o modo JSON do modelo."""
    item = Extracao.model_json_schema()
    defs = item.pop("$defs", {})
    item.get("properties", {}).pop("revisar", None)   # campo nosso, não do LLM
    return {"type": "object", "properties": {"extracoes": {"type": "array", "items": item}},
            "required": ["extracoes"], "$defs": defs}


ESQUEMA = _esquema()

PROMPT = """Você é analista de fraude de um banco. Cada item abaixo é o relato de uma vítima de golpe por Pix,
escrito do jeito dela. Extraia os dados de CADA relato, devolvendo um item por relato com o mesmo relato_id.

Regras:
1. Cada campo traz `valor` e `evidencia`. `evidencia` é o trecho LITERAL do relato de onde o valor saiu
   (copie do texto, sem corrigir). Se o dado não está no relato, deixe o campo null. Não invente.
2. chaves_pix: toda chave para onde a vítima mandou dinheiro. tipo = cpf | cnpj | email | telefone | aleatoria.
   `valor` como está no texto. Uma chave que é telefone vai SÓ aqui, não em telefones.
3. telefones_golpista: número de onde o golpista ligou ou mandou mensagem (o WhatsApp que falava com a vítima).
   O número que APARECEU NO VISOR/na tela da ligação NÃO entra (pode ser falsificado): ignore-o.
4. assinatura (traços que a quadrilha repete):
   - nome_atendente: nome que o golpista usou ("Carlos da segurança" -> "Carlos").
   - protocolo: número de protocolo que ele passou, como está no texto.
   - link_perfil: site, link, domínio ou @perfil que o golpista mandou ou usou.
   - telefone_contato: número que o golpista PASSOU para a vítima ligar ou chamar no WhatsApp.
   - frase_tipica: frase marcante que ele repetiu, entre aspas se houver.
5. banco_destino: banco/instituição da conta que RECEBEU o Pix (onde aparece o titular).
   O banco que o golpista DIZ REPRESENTAR ("era da central do Bradesco") NÃO é o banco de destino.
6. nome_recebedor: titular que apareceu na conta que recebeu o Pix.
7. valor_total: total que a vítima perdeu, como está no texto. data_fato: data do golpe, como está no texto.
8. canal: ligacao | whatsapp | instagram | site | sms | telegram | outro (por onde o golpe começou).
9. roteiro_tipo: um de {roteiros}. roteiro_resumo: uma frase com o que aconteceu.
10. sinais: outros detalhes úteis (pedido de sigilo, urgência, app instalado), cada um com evidência.

Relatos:
{relatos}
"""


# ---------- LLM ----------
def _gemini(prompt: str, esquema: dict) -> dict:
    from google import genai
    from google.genai import errors, types
    cli = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
    modelo = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
    # no lote offline vale esperar; numa requisição (Vercel) LLM_TENTATIVAS/LLM_ESPERA_MAX baixos
    # fazem o erro chegar rápido e o POST /relatos cair na regex antes do timeout
    tentativas = max(1, int(os.environ.get("LLM_TENTATIVAS", "6")))  # 0 faria _gemini devolver None
    espera_max = float(os.environ.get("LLM_ESPERA_MAX", "30"))
    for tentativa in range(tentativas):
        try:
            r = cli.models.generate_content(model=modelo, contents=prompt, config=types.GenerateContentConfig(
                response_mime_type="application/json", response_json_schema=esquema, temperature=0))
            return json.loads(r.text)
        except errors.APIError as e:
            msg = str(e)
            if e.code == 429 and "per day" in msg.lower():
                raise RuntimeError("cota diária do Gemini acabou") from e
            if e.code in (429, 500, 503) and tentativa < tentativas - 1:
                m = re.search(r"retry in ([\d.]+)s|'retryDelay': '(\d+)s'", msg)
                espera = float(next(g for g in m.groups() if g)) if m else 2 ** tentativa + random.random()
                time.sleep(min(espera, espera_max))
                continue
            raise


def _anthropic(prompt: str, esquema: dict) -> dict:
    import anthropic
    cli = anthropic.Anthropic()
    r = cli.messages.create(model="claude-haiku-5-5", max_tokens=16000,
                            tools=[{"name": "responder", "description": "Devolve a resposta no esquema",
                                    "input_schema": esquema}],
                            tool_choice={"type": "tool", "name": "responder"},
                            messages=[{"role": "user", "content": prompt}])
    return next(b.input for b in r.content if b.type == "tool_use")


def chamar_llm_esquema(prompt: str, esquema: dict) -> dict:
    """Gemini com resposta no esquema JSON dado; reserva Haiku se houver ANTHROPIC_API_KEY."""
    if os.environ.get("S1_LLM", "gemini") == "anthropic":
        return _anthropic(prompt, esquema)
    try:
        return _gemini(prompt, esquema)
    except Exception:
        if os.environ.get("ANTHROPIC_API_KEY"):
            return _anthropic(prompt, esquema)
        raise


def chamar_llm(prompt: str) -> dict:
    return chamar_llm_esquema(prompt, ESQUEMA)


# ---------- extração ----------
def extrair_lote(itens: list[dict]) -> dict[str, Extracao]:
    """itens = [{"id", "texto"}]. Devolve {id: Extracao}; quem faltar ou vier inválido fica de fora."""
    prompt = PROMPT.format(roteiros=" | ".join(ROTEIROS),
                           relatos=json.dumps([{"relato_id": i["id"], "texto": i["texto"]} for i in itens],
                                              ensure_ascii=False, indent=1))
    resp = chamar_llm(prompt)
    ids = {i["id"] for i in itens}
    out = {}
    for bruto in resp.get("extracoes", []) or []:
        rid = str(bruto.get("relato_id", ""))
        if rid not in ids:
            continue
        try:
            out[rid] = Extracao.model_validate({**bruto, "relato_id": rid, "revisar": False})
        except Exception:
            pass
    return out


def extrair_um(relato_id: str, texto: str) -> Extracao:
    """Um relato (POST /relatos). Se o LLM falhar, devolve Extracao vazia com revisar=True."""
    try:
        r = extrair_lote([{"id": relato_id, "texto": texto}])
        if relato_id in r:
            return r[relato_id]
    except Exception as e:
        print("extrair_um falhou:", str(e)[:120])
    return Extracao(relato_id=relato_id, revisar=True)


def gravar(e: Extracao) -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    (CACHE / f"{e.relato_id}.json").write_text(json.dumps(e.model_dump(), ensure_ascii=False, indent=1),
                                               encoding="utf-8")


def _processar(lote: list[dict]) -> tuple[int, int]:
    """Extrai um lote; quem faltar tenta de novo sozinho; quem falhar de vez grava revisar=True."""
    try:
        feitos = extrair_lote(lote)
    except Exception as e:
        print("  lote falhou:", str(e)[:120])
        feitos = {}
    ruins = 0
    for item in lote:
        e = feitos.get(item["id"]) or extrair_um(item["id"], item["texto"])
        ruins += e.revisar
        gravar(e)
    return len(lote), ruins


def extrair_todos(refazer: bool = False, paralelo: int = 6) -> None:
    relatos = [{"id": r["id"], "texto": r["texto"]}
               for r in json.loads((RAIZ / "dados" / "relatos.json").read_text(encoding="utf-8"))]
    if not refazer:
        relatos = [r for r in relatos if not (CACHE / f"{r['id']}.json").exists()]
    lotes = [relatos[i:i + LOTE] for i in range(0, len(relatos), LOTE)]
    print(f"{len(relatos)} relatos a extrair em {len(lotes)} lotes de até {LOTE} ({paralelo} em paralelo)")
    t0, total, ruins = time.time(), 0, 0
    with ThreadPoolExecutor(max_workers=paralelo) as ex:
        for fut in as_completed([ex.submit(_processar, l) for l in lotes]):
            n, r = fut.result()
            total, ruins = total + n, ruins + r
            print(f"  {total}/{len(relatos)} extraídos ({ruins} para revisar) — {time.time() - t0:.0f}s")
    print(f"pronto: {total} relatos, {ruins} com revisar=True, {time.time() - t0:.0f}s")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--refazer", action="store_true")
    ap.add_argument("--paralelo", type=int, default=6)
    a = ap.parse_args()
    extrair_todos(a.refazer, a.paralelo)
