import json
from pathlib import Path

from backend.app import kits
from backend.app.kits import buscar_kits

RAIZ = Path(__file__).resolve().parents[2]


def test_bate_em_relato_ao_vivo():
    v1 = next(r for r in json.loads((RAIZ / "dados" / "ao_vivo.json").read_text(encoding="utf-8")) if r["id"] == "V-1")
    achados = buscar_kits(v1["texto"])
    assert achados and achados[0].id == "KIT-01"
    assert achados[0].trecho.lower() in v1["texto"].lower()
    assert len(achados) <= 2


def test_nao_bate_em_texto_qualquer():
    assert buscar_kits("Comprei um sofá na loja do bairro e ele chegou com defeito.") == []


def test_excecao_vira_lista_vazia(monkeypatch):
    def quebra(*a, **k):
        raise RuntimeError("catálogo ilegível")
    monkeypatch.setattr(kits, "_buscar", quebra)
    assert buscar_kits("conta bloqueada em 30 minutos") == []
