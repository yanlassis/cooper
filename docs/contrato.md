# Contrato de dados

A fonte da verdade são os modelos em `backend/app/contrato.py`. Os exemplos ficam em `mock/` (e em `frontend/public/mock/`).

| Rota | Devolve | Mock |
|---|---|---|
| `GET /grupos?modo=chave\|completo` | `RespostaGrupos`: números-chave, grupos, nós (com x/y) e arestas | `grupos_chave.json`, `grupos_completo.json` |
| `GET /grupos/{id}` | `DetalheGrupo`: relatos com extração e evidências, entidades, ligações com motivo e confiança | `grupo_G-01.json` |
| `POST /grupos/{id}/dossie` | `Dossie`: seções → frases → citações `R-xxx` | `dossie_G-01.json` |
| `POST /relatos` `{texto}` | `RespostaRelato`: extração, `grupo_id` (null = caso novo), motivo, confiança e `extracao_por_regras` (demonstração sem LLM) | `relato_novo.json` |
| `GET /metricas` | `Metricas`: os dois modos nos 20% de teste | `metricas.json` |

Para regerar os mocks: `.venv/bin/python -m mock.gerar_mock`.

Nó: `tipo` relato (tinta), chave (cobalto), telefone, traco. Aresta `tipo=traco` é tracejada. `grupo_id=null` é isolado (vermelho).
