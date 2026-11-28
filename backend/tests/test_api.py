import json
from pathlib import Path

from fastapi.testclient import TestClient

from backend.app.main import app

RAIZ = Path(__file__).resolve().parents[2]


def test_api_analisa_o_texto_do_relato():
    primeiro, *_, isolado = json.loads((RAIZ / "dados" / "ao_vivo.json").read_text())
    with TestClient(app) as client:
        ligado = client.post("/relatos", json={"texto": primeiro["texto"]})
        novo = client.post("/relatos", json={"texto": isolado["texto"]})

    assert ligado.status_code == novo.status_code == 200
    ligado, novo = ligado.json(), novo.json()
    assert ligado["extracao_por_regras"] and novo["extracao_por_regras"]
    assert ligado["relato_id"] != novo["relato_id"]
    assert ligado["grupo_id"] is not None
    assert any(chave["evidencia"] in primeiro["texto"] for chave in ligado["extracao"]["chaves_pix"])
    assert novo["grupo_id"] is None and novo["confianca"] is None and novo["tracos"] == []
