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

## Alerta de possível laranja (campos opcionais, 28/11 ~10:00)

Regra: chave Pix que recebe de 3 ou mais vítimas em até 7 dias (`backend/app/alertas.py`). Telefone não entra.

- `No.status = "laranja_provavel"` nos nós de chave → cor Risco (#D6453D).
- `Entidade.status` + `Entidade.motivo` em `GET /grupos/{id}`; as entidades com alerta vêm primeiro.
- `NumerosChave.laranjas_provaveis`: quantas chaves têm alerta.

O Cooper só aponta, nunca acusa: o texto do motivo sempre termina com "revisar antes de qualquer bloqueio".

## Linha do tempo do grupo (campo opcional, 28/11 ~10:10)

`DetalheGrupo.linha_do_tempo`: uma entrada por semana (segunda a domingo), do primeiro ao último relato, sem pular semana vazia. Cada `PontoTempo` traz `relatos`, `prejuizo`, `chaves` ativas na semana e `chaves_novas` (a chave aparece pela primeira vez → troca de laranja).
