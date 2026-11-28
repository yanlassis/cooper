# cooper

O Cooper lê relatos de vítimas de golpe no Pix, extrai as pistas com o trecho de onde saíram e liga os relatos da mesma quadrilha, mesmo quando ela troca de conta laranja.

Track: Segurança. Feito na hackathon de 28/11/2026, do zero, neste repositório.

## Demo online (sem instalar nada)

**https://cooper-five-pi.vercel.app**

O front e a API estão no mesmo deploy (Vercel); a API responde em `/api`, com a documentação em [`/api/docs`](https://cooper-five-pi.vercel.app/api/docs).

Para testar em 2 minutos:
1. Abra o site e entre no app. No **Painel**, alterne **"só chave" × "chave + traços"**: 11 grupos pequenos viram 3 quadrilhas inteiras.
2. Abra um grupo, por exemplo "Falsa central — Ricardo Menezes": relatos com evidência grifada, linha do tempo das contas laranja e o chip "laranja provável". Clique em **Gerar dossiê**.
3. Em **Relato novo**, cole um dos relatos de [`dados/ao_vivo.json`](dados/ao_vivo.json), ou escreva um com as suas palavras a partir de um [cartão do jurado](docs/cartoes-jurado.md). A extração usa o Gemini ao vivo, em cerca de 3 s, e mostra o grupo, o motivo e a confiança. Um relato sem traço em comum deve dar "caso novo".
4. Em **Métricas**, os dois modos lado a lado, nos 20% de teste.

Os dados são fictícios (veja "Dados" abaixo). Se o LLM falhar ou a cota acabar, o relato novo cai na extração por regex, e o painel e os dossiês vêm do cache.

## O problema

Cada contestação de golpe chega ao banco sozinha, e o cruzamento usual é pela chave Pix. Como a quadrilha troca de laranja toda semana, os casos dela se espalham em grupos pequenos, que parecem golpes soltos. O Cooper segue o relato, não só o dinheiro: liga pela infraestrutura que a quadrilha repete (telefone de contato, link, perfil). O que pode vir de um kit vendido pronto (nome do atendente, formato do protocolo, frase) só reforça uma ligação, nunca liga sozinho.

Quem usa: o analista de fraude do banco, que recebe as contestações do MED 2.0 e tem prazo para agir.

## Como rodar (3 comandos, sem chave de API)

Pré-requisitos: Python 3.11+ e Node 20+. O `uv` é opcional (se existir, o `setup` usa).

```bash
make setup   # cria .venv, instala as dependências do Python e do front
make api     # API em http://localhost:8000  (docs em /docs)
make front   # front em http://localhost:5173
```

**No Windows** (sem `make`), no PowerShell, a partir da pasta do repositório:

```powershell
python -m venv .venv; .venv\Scripts\python -m pip install -r requirements.txt; cd frontend; npm install; cd ..
.venv\Scripts\python -m uvicorn backend.app.main:app --port 8000     # API em http://localhost:8000
cd frontend; npm run dev                                               # em outro terminal: front em http://localhost:5173
```

**Modo sem chave:** os relatos reescritos (`dados/relatos.json` e `cache/reescrita/`), as extrações (`cache/extracao/`) e os dossiês (`cache/dossie/`) estão commitados. Sem `.env`, tudo sai do cache.

Para chamar os modelos de novo, copie `.env.example` para `.env` e preencha `GEMINI_API_KEY` (ou `ANTHROPIC_API_KEY` com `S1_LLM=anthropic`).

Outros comandos:

```bash
make test        # testes (normalização, ligação, métricas)
make metricas    # os dois modos nos 20% de teste
.venv/bin/python -m backend.app.metricas --fonte cache   # com a extração real do LLM
```

No Windows, troque `make test` por `.venv\Scripts\python -m pytest -q backend/tests` e `.venv/bin/python` por `.venv\Scripts\python`.

## Como funciona

```
relato ──LLM──> pistas com evidência ──código──> normaliza ──código──> núcleos + união por traços ──LLM──> dossiê com citações
```

1. **Extração (LLM):** chaves Pix, telefones, banco de destino, roteiro e a assinatura da quadrilha (nome do falso atendente, protocolo, link/perfil, telefone de contato, frase típica). Cada campo traz o trecho do relato de onde saiu. Saída validada por esquema pydantic.
2. **Normalização (código):** telefone só com dígitos e sem o 55; CPF com 11 dígitos, CNPJ com 14; e-mail e chave aleatória em minúsculas; nomes sem acento e sem título.
3. **Ligação (código, `backend/app/ligar.py`):**
   - **Núcleo:** relatos com a mesma chave Pix ou o mesmo telefone do golpista (confiança alta).
   - **União de núcleos:** telefone de contato e link/perfil (peso 1,0) unem sozinhos. Nome completo do atendente e formato do protocolo (0,5 cada) só unem juntos. Primeiro nome, começo do protocolo e frase típica (0,2) nunca unem.
   - O número que aparece no visor da ligação não liga relatos, porque pode ser falsificado.
   - Um relato solto entra só no grupo com que tem mais traços, para não virar ponte entre dois grupos.
   - Roteiro, período e banco de destino só aumentam a confiança.
   - **Modo "só chave"** para nos núcleos; **"chave + traços"** faz a união.
4. **Dossiê:** os números (vítimas, prejuízo, período, chaves por volume, % de vítimas com 60 anos ou mais) são calculados por código. O LLM escreve só o modus operandi e os próximos passos, e toda frase cita os relatos de origem.
5. **Kits de golpe conhecidos (recuperação, `backend/app/kits.py`):** no relato novo, o Cooper procura (busca aproximada, sem LLM) frases e protocolos de um catálogo de kits em `dados/kits_conhecidos.json`, e mostra o kit e o trecho que bateu.
   Os kits são fictícios e só informam o analista: frase de kit é copiada entre quadrilhas, por isso nunca liga casos nem muda grupo, motivo ou confiança.

Os parâmetros da ligação são calibrados **só nos 80% de treino** (`backend/app/calibrar.py`) e salvos em `dados/calibracao.json`. A API só lê esse arquivo.

## Dados (sintéticos) e gabarito

Os dados são fictícios. **Primeiro o gabarito, depois o texto:**

- `dados/gerar_gabarito.py` sorteia por código (seed fixa 2811) os fatos de 300 relatos: 4 quadrilhas com 60 relatos cada, e 60 isolados.

  | Quadrilha | Roteiro | Laranjas | Traços plantados |
  |---|---|---|---|
  | A | Falsa central do banco | 5 | nome do atendente, protocolo SEG-NNNNNN, telefone de retorno fixo, frase |
  | B | Falso parente no WhatsApp | 4 | só traços fracos (primeiro nome, frase), de propósito |
  | C | Loja falsa no Instagram | 3 + 1 CNPJ | primeiro nome, perfil e site da loja, frase |
  | D | Falsa central quase igual à A | 4 | nome completo, protocolo 2026/NNNNNN, link do token, WhatsApp; usa a mesma frase da A em 25% dos relatos |

- `dados/reescrever.py` manda os fatos ao LLM, que **só os reescreve** como relato em primeira pessoa. O código confere se cada pista sorteada aparece literalmente no texto; se faltar, pede de novo e, na última tentativa, completa com uma frase-modelo (1 dos 300).
- Quem decide de qual quadrilha é cada relato é o código, antes de o texto existir. Por isso a avaliação não é "IA corrigindo IA".

Ruído planejado:
- Telefone em 4 grafias, CPF e CNPJ com e sem pontuação, e o nome do recebedor variando.
- Cada traço falta em 30% a 50% dos relatos da quadrilha.
- Uma quadrilha faz vítimas em vários estados, e o banco de destino é sorteado por laranja.
- **10% dos relatos sem chave Pix** (só o telefone).
- **3% com duas transferências** (pontes entre laranjas da mesma quadrilha). Com 5%, o modo "só chave" já chega a ARI 0,90 e o contraste entre os dois modos some; por isso usamos 3% e declaramos o valor aqui.
- Um terço dos isolados tem uma isca, um nome comum ou a frase de um kit, que não pode ser agrupada.
- A e D têm períodos sobrepostos, então o desempate depende dos traços, não da data.

O split 80/20 é estratificado por quadrilha (`dados/split.json`). As métricas mostradas são as dos 20% de teste.

## Teste com relatos escritos à mão (kit do dia)

É o teste que vale, porque os traços dos dados sintéticos foram plantados pelo próprio time.

1. **11:43:** `dados/kit_dia/gerar_kit.py` sorteou por código 12 cartões de caso (3 quadrilhas novas, de 4, 3 e 3 cartões, e 2 isolados com isca) e o gabarito. **Só o sha256 do gabarito foi commitado** (`gabarito.sha256`, commit `cec1c57`).
2. Quatro pessoas do time escreveram um relato por cartão, à mão (`dados/kit_dia/relatos/`).
3. **14:10:** o lacre foi aberto. O `sha256` do `gabarito.json` confere com o do commit `cec1c57`. Para conferir: `sha256sum dados/kit_dia/gabarito.json`.
4. O `dados/kit_dia/avaliar_kit.py` mede o Cooper real (extração com LLM e ligação) contra a busca sem IA (regex).

| 12 relatos à mão | Ligações certas | Ligações erradas | Isolados fora | Quadrilhas inteiras |
|---|---|---|---|---|
| Sem IA, só chave | 2 de 12 | 0 | 2 de 2 | 0 de 3 |
| Sem IA, chave + traços | 4 de 12 | 0 | 2 de 2 | 1 de 3 |
| **Cooper (oficial)** | **4 de 12** | **0** | **2 de 2** | **1 de 3** |
| Cooper, depois da correção #28 | 5 de 12 | 0 | 2 de 2 | 1 de 3 |

Ressalvas declaradas:
- **Correção durante o teste:** com o lacre ainda fechado, encontramos um defeito de leitura (dois links num campo só) e o corrigimos no PR #28. O número oficial é o de **antes** da correção (commit `2e2b07a`). Como o P1 gerou o kit, nada mais na ligação foi mudado antes da avaliação.
- **Relatos editados:** em K01 e K02, o agente de IA de quem escreveu corrigiu o nome, o valor e a chave para o que estava no cartão (registrado no PR #18). Sem esses dois relatos, sobram 10: só chave 1 de 7, regex com traços 3 de 7, Cooper oficial 3 de 7, Cooper depois do #28 4 de 7, sempre com 0 ligações erradas (`resultado_10_sem_edicao.json`).
- **Kit antigo:** os 15 relatos de `dados/teste_mao/` ficaram sem avaliação, porque o gabarito original se perdeu e não foi reconstruído.

## Métricas

As métricas são calculadas por pares de relatos (precisão, revocação e F1), além do ARI.
- **Quadrilha recuperada:** existe um grupo com pureza de 90% ou mais e cobertura de 80% ou mais.
- **Ligações falsas:** pares de relatos sem relação no mesmo grupo. É o pior erro.
- **Isolados sozinhos:** isolados que ficaram fora de qualquer grupo.

Os números são de dados sintéticos com traços plantados pelo próprio time, então são otimistas. O relato real é mais bagunçado, e é isso que o piloto precisa medir. Ponto fraco conhecido: o falso parente (B) quase não deixa infraestrutura e fica partido.

## Verifique você mesmo

O teste com relatos escritos à mão (o "kit do dia") foi feito para que ninguém, nem o time, pudesse ajustar o resultado. O gabarito (qual relato é de qual quadrilha) foi sorteado por código e lacrado: só o hash sha256 dele entrou no git, no commit `cec1c57` (28/11, 11:43), **antes** de existir qualquer relato escrito à mão. Os relatos foram escritos por pessoas do time a partir de cartões, sem ver o gabarito. O gabarito nunca é enviado ao LLM.

Para conferir:

```bash
git log --format="%h %ad %s" -- dados/kit_dia/gabarito.sha256 dados/kit_dia/relatos/
#   o commit do gabarito.sha256 (cec1c57) vem antes dos commits dos relatos

sha256sum dados/kit_dia/gabarito.json            # depois que o lacre for aberto
#   tem de bater com o conteúdo de dados/kit_dia/gabarito.sha256

.venv/bin/python -m dados.kit_dia.avaliar_kit
#   confere o lacre e mede o Cooper contra a busca sem IA
```

No Windows (PowerShell): `Get-FileHash dados\kit_dia\gabarito.json` no lugar do `sha256sum` (o hash sai em maiúsculas; compare sem diferenciar), e `.venv\Scripts\python` no lugar de `.venv/bin/python`.

## Estrutura

```
backend/app/contrato.py   formato de cada rota (fonte da verdade; exemplos em mock/)
backend/app/main.py       API FastAPI
backend/app/servico.py    agrupamento → respostas no formato do contrato
backend/app/ligar.py      núcleos + união por traços
backend/app/normalizar.py normalização por código
backend/app/metricas.py   métricas contra o gabarito
backend/app/calibrar.py   calibração nos 80% de treino
dados/                    gerador, gabarito, relatos, split, calibração
cache/                    reescrita, extração e dossiê (commitados)
frontend/                 Vite + cytoscape
docs/contrato.md          resumo das rotas
```

## Modelos, APIs e ferramentas

- **Gemini 3.5 Flash-Lite** (`gemini-3.5-flash-lite`, Google AI Studio): reescrita dos relatos, extração e dossiê.
- **Claude Haiku 5.5** (`claude-haiku-5-5`, API da Anthropic): reserva, com a mesma interface (`S1_LLM=anthropic`).
- **Claude Code**: assistente de código, usado durante o desenvolvimento.
- Bibliotecas: FastAPI, pydantic, networkx, scikit-learn (ARI), rapidfuzz, unidecode, Vite, cytoscape.js.

## Time

- Yan: P1, repositório, dados, ligação e métricas; apresenta o pitch.
- Pietro: P2, backend.
- Gregol: P3, front-end.
- Gabre: P4, front, testes e QA.

Como contribuir: veja [CONTRIBUTING.md](CONTRIBUTING.md). Tarefas do momento: [docs/AGORA.md](docs/AGORA.md).
