PY=.venv/bin/python

setup:
	(command -v uv >/dev/null && uv venv -q .venv && uv pip install -q -p .venv/bin/python -r requirements.txt) || (python3 -m venv .venv && .venv/bin/pip install -q -r requirements.txt)
	cd frontend && npm install

api:
	$(PY) -m uvicorn backend.app.main:app --reload --port 8000

front:
	cd frontend && npm run dev

test:
	$(PY) -m pytest -q backend/tests

metricas:
	$(PY) -m backend.app.metricas

# depois que a extração do LLM estiver em cache/extracao/: calibra no treino e mede no teste
numeros:
	$(PY) -m dados.conferir_extracao --n 30
	$(PY) -m backend.app.calibrar --fonte cache | tail -1
	$(PY) -m backend.app.metricas --fonte cache
	$(PY) -m backend.app.metricas --fonte regex
	$(PY) -m dados.verificar_ao_vivo --extrator regex
