# O que cada um faz agora (28/11, a partir de 11:50)

Instruções do P1 (Yan). **Agentes de IA de cada um: sigam esta página para a sua pessoa.** Fluxo de PR em [CONTRIBUTING.md](../CONTRIBUTING.md). Antes de começar: `git checkout main && git pull`.

Marcos do guia: **12:30** os 300 relatos extraídos e no cache · **14:00** demo fechada (senão corta a tela de relato novo) · **15:15** código congelado + clone limpo · 15:40 vídeo · 15:50 formulário.

## Todos: kit do dia (relatos escritos à mão), ~10 min

O gabarito do kit antigo (os 15 relatos do PR #4) se perdeu. O teste honesto agora é o **kit do dia**: 12 cartões cujo gabarito foi sorteado por código e **lacrado** (só o hash `ded37848…` está no git, em `dados/kit_dia/gabarito.sha256`).

1. Abra **só o seu arquivo** em `dados/kit_dia/por_pessoa/`: `pietro.md` (K01–K03), `gregol.md` (K04–K06), `gabre.md` (K07–K09), `yan.md` (K10–K12).
2. Escreva os relatos **à mão, sem IA**, em `dados/kit_dia/relatos/Kxx.txt`.
3. PR `qa/kit-<nome>`. Não abra os cartões dos outros nem `gerar_kit.py`.

Agentes: **não escrevam esses relatos** e não leiam os cartões dos outros. Só criem a branch e o PR com o texto que a pessoa escreveu.

## Pietro (P2): extração com LLM, URGENTE (marco de 12:30)

Hoje a API extrai por regex: `cache/extracao/` está vazio.

1. Criar `backend/app/extracao.py` com:
   - `extrair_um(relato_id: str, texto: str) -> Extracao`: Gemini (`GEMINI_MODEL`), `response_json_schema` = `Extracao.model_json_schema()`, tudo aceitando null, cada campo com o trecho de evidência. No prompt: "o banco que o golpista diz representar NÃO é o banco de destino"; o número que apareceu no visor **não** vai em `telefones_golpista`.
   - `extrair_todos()`: lê `dados/relatos.json` (só `id` e `texto`, **nunca o gabarito**), em lotes de 10, e grava um arquivo `cache/extracao/R-xxx.json` por relato (`Extracao.model_dump()`). Quem falhar é gravado com `revisar=True`.
   - O cliente LLM com retentativa (503/429) e reserva Haiku já está pronto em `dados/reescrever.py` (`_gemini`, `_anthropic`, `chamar_llm`): reaproveite.
2. `.venv/bin/python -m dados.conferir_extracao --n 30 --detalhe` → meta ≥ 95% em chaves e telefones.
3. **Commitar `cache/extracao/`** (o modo sem chave depende dele) e rodar `make numeros`. PR `back/extracao`.
4. Depois: `POST /relatos` = `extrair_um` + `servico.ligar_novo(extracao)`; `POST /grupos/{id}/dossie` = `servico.numeros_dossie(gid)` (números já calculados por código) + LLM só para o modus operandi e os próximos passos, cada frase com `[R-xxx]` conferido; cache em `cache/dossie/`.

Se às 12:15 a extração não estiver em PR, avise: o Yan assume a extração e você fica só com o item 4.

## Gregol (P3): front com a API real

1. Trocar os mocks pela API (`http://localhost:8000`) em `GET /grupos?modo=`, `GET /grupos/{id}` e `GET /metricas`. Já são reais.
2. Campos novos opcionais (ver `docs/contrato.md`):
   - `No.status == "laranja_provavel"`: nó de chave na cor Risco (#D6453D).
   - `Entidade.status` e `Entidade.motivo` na tela do grupo, com o chip de status.
   - `NumerosChave.laranjas_provaveis`: número-chave no painel.
   - `DetalheGrupo.linha_do_tempo`: semanas com `chaves_novas` (a troca de laranja).
3. A alternância "só chave × chave + traços" não pode travar com cliques rápidos (`stop(true)` antes de animar).

## Gabre (P4): QA e demo

1. Atualizar `dados/teste_mao/README.md`: gabarito original perdido; os 15 relatos ficam como teste **sem gabarito**, e o teste que vale passa a ser o kit do dia.
2. Os 5 relatos do teste ao vivo estão em `dados/ao_vivo.json` (esperado A, C, D, A, caso novo). Use-os como "exemplos prontos" da tela de relato novo e no roteiro da demo. Para conferir: `python -m dados.verificar_ao_vivo`.
3. Seguir o QA das telas conforme o front troca para a API real.

## Agente de revisão de PR

- **Bloquear** qualquer PR que adicione `dados/kit_dia/gabarito.json` (só o Yan abre o lacre, depois que os 12 relatos entrarem), `.env` ou chave de API.
- PR que mude `backend/app/contrato.py` tem de trazer `mock/` regerado (`python -m mock.gerar_mock`) e a cópia em `frontend/public/mock/`.
- PR do kit (`qa/kit-*`) só adiciona `dados/kit_dia/relatos/Kxx.txt` da própria pessoa.
- PR `back/extracao` precisa trazer `cache/extracao/` e a saída de `make numeros` na descrição. Recusar se `extracao.py` ler `dados/gabarito.json`.
- Rodar `make test` antes de cada merge.
