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
