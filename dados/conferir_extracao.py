"""Confere a extração (cache/extracao/<id>.json) contra o gabarito.

Critério do guia: em 30 relatos, 95% ou mais das chaves e telefones batem.
    .venv/bin/python -m dados.conferir_extracao [--n 30] [--fonte cache|regex] [--detalhe]

Compara valores NORMALIZADOS (as 4 grafias do telefone contam como acerto).
O gabarito é só para conferir: nunca entra no prompt da extração.
"""
import argparse
import json
from pathlib import Path

from backend.app import normalizar as nz
from backend.app.ligar import pistas

RAIZ = Path(__file__).resolve().parents[1]


def esperado(f: dict) -> dict[str, set]:
    chaves = {f"{nz.chave_pix(t['chave_tipo'], t['chave'])}" for t in f["transferencias"] if t["chave"]}
    tels = set()
    for v in (f.get("telefone_golpista"), f["tracos"].get("telefone_contato")):
        n = nz.telefone(v)
        if n:
            tels.add(n)
    t = f["tracos"]
    out = {"chaves": chaves, "telefones": tels}
    out["link_perfil"] = {nz.link(t["link_perfil"])} if t.get("link_perfil") else set()
    out["nome_atendente"] = {nz.nome(t["nome_atendente"])} if t.get("nome_atendente") else set()
    out["protocolo"] = {nz.protocolo_formato(t["protocolo"])} if t.get("protocolo") else set()
    out["roteiro"] = {f["roteiro_tipo"]}
    return out


def obtido(e) -> dict[str, set]:
    p = pistas(e)
    a = e.assinatura
    nome = nz.nome(a.nome_atendente.valor) if a and a.nome_atendente and a.nome_atendente.valor else None
    chaves = {nz.chave_pix(c.tipo, c.valor) for c in (e.chaves_pix or [])} - {None}
    return {
        "chaves": chaves,
        "telefones": set(p.tracos.get("telefone_contato", set())),   # golpista + contato (sem o do visor)
        "link_perfil": set(p.tracos.get("link_perfil", set())),
        "nome_atendente": {nome} if nome else set(),
        "protocolo": set(p.tracos.get("protocolo_formato", set())),
        "roteiro": {e.roteiro_tipo.valor} if e.roteiro_tipo and e.roteiro_tipo.valor else set(),
    }


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=30)
    ap.add_argument("--fonte", default="cache")
    ap.add_argument("--detalhe", action="store_true")
    a = ap.parse_args()
    gab = {f["id"]: f for f in json.loads((RAIZ / "dados" / "gabarito.json").read_text(encoding="utf-8"))["relatos"]}
    if a.fonte == "regex":
        from backend.app.regex_base import extrair
        rel = {r["id"]: r["texto"] for r in json.loads((RAIZ / "dados" / "relatos.json").read_text(encoding="utf-8"))}
        ex = [extrair(i, rel[i]) for i in sorted(gab)[: a.n]]
    else:
        from backend.app.contrato import Extracao
        arqs = sorted((RAIZ / "cache" / "extracao").glob("R-*.json"))[: a.n]
        ex = [Extracao(**json.loads(p.read_text(encoding="utf-8"))) for p in arqs]
    if not ex:
        raise SystemExit("nenhuma extração em cache/extracao/ (um Extracao por arquivo, R-xxx.json)")
    tot = {}
    for e in ex:
        esp, obt = esperado(gab[e.relato_id]), obtido(e)
        for k in esp:
            ok = len(esp[k] & obt[k])
            falta = esp[k] - obt[k]
            sobra = obt[k] - esp[k]
            t = tot.setdefault(k, [0, 0, 0])
            t[0] += ok
            t[1] += len(esp[k])
            t[2] += len(sobra)
            if a.detalhe and (falta or sobra):
                print(f"  {e.relato_id} {k}: faltou {sorted(falta)} sobrou {sorted(sobra)}")
    print(f"{len(ex)} relatos, fonte {a.fonte}")
    for k, (ok, n, sobra) in tot.items():
        pct = 100 * ok / n if n else 100.0
        marca = "  <- meta 95%" if k in ("chaves", "telefones") and pct < 95 else ""
        print(f"  {k:15s} {ok}/{n} ({pct:.0f}%)  inventados: {sobra}{marca}")
