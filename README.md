# Cooper

**O Cooper lê relatos de vítimas de golpe no Pix, extrai as pistas com o trecho de onde cada uma saiu e liga os relatos da mesma quadrilha, mesmo quando ela troca de conta laranja.**

> Projeto desenvolvido em um dia, na hackathon de **28/11/2026** (track **Segurança**), do zero, neste repositório. É um protótipo de pesquisa: os dados são fictícios e os números abaixo foram medidos com eles. Não é um produto em produção.

**Demo online:** https://cooper-five-pi.vercel.app (API em `/api`, documentação em [`/api/docs`](https://cooper-five-pi.vercel.app/api/docs))

---

## Sumário

- [O problema](#o-problema)
- [O que o Cooper faz](#o-que-o-cooper-faz)
- [Resultados](#resultados)
- [Como funciona](#como-funciona)
- [Como rodar](#como-rodar)
- [Teste rápido da demo](#teste-rápido-da-demo)
- [Dados sintéticos e gabarito](#dados-sintéticos-e-gabarito)
- [Teste com relatos escritos à mão (kit do dia)](#teste-com-relatos-escritos-à-mão-kit-do-dia)
- [Limitações](#limitações)
- [Relação com o que já existe](#relação-com-o-que-já-existe)
- [Próximos passos](#próximos-passos)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Modelos e ferramentas](#modelos-e-ferramentas)
- [Time](#time)

---

## O problema

Vítimas de golpe no Pix perdem muito dinheiro e quase nunca recebem de volta:

- Cerca de **24 milhões** de brasileiros caíram em golpe de Pix ou boleto falso entre julho de 2024 e junho de 2025, com prejuízo estimado em **R$ 29 bilhões** ([FBSP/Datafolha](https://publicacoes.forumseguranca.org.br/server/api/core/bitstreams/33ed3320-fc11-45f9-a909-ed69eba48cfd/content)).
- Em 2025, o Mecanismo Especial de Devolução (MED) do Banco Central recuperou em média **9,3% do valor contestado** ([Banco Central](https://www.bcb.gov.br/content/estabilidadefinanceira/pix/MED/MED_2-0_Circuito_Pix-Dia_1.pdf)).

**A causa que o Cooper ataca:** cada contestação chega ao banco sozinha, e o cruzamento usual é pela chave Pix. A quadrilha troca de conta laranja toda semana, então os casos dela se espalham em grupos pequenos que parecem golpes soltos. Cada um é pequeno demais pra virar investigação, e o dinheiro já passou pra outra conta quando o bloqueio chega.

**A ideia:** a conta laranja é descartável, mas a quadrilha reaproveita o telefone de retorno, o perfil, o link e o "atendente" do golpe. Essas pistas não estão na transação, e sim no **texto que a vítima escreve**. O Cooper segue o relato, não só o dinheiro.

**Quem usa:** o analista de fraude do banco, que recebe as contestações do MED 2.0 e tem prazo pra agir.

## O que o Cooper faz

1. **Extrai pistas do relato** com um LLM: chaves Pix, telefones, banco de destino, roteiro e a assinatura da quadrilha (atendente falso, protocolo, link ou perfil, telefone de contato, frase típica). **Cada pista vem com o trecho do relato de onde saiu.**
2. **Liga os relatos da mesma quadrilha** num grafo. Cada ligação mostra o motivo e a confiança.
3. **Compara dois modos**: *só chave* (como se cruza hoje) e *chave + traços*.
4. **Gera um dossiê por quadrilha**: os números são calculados por código, e cada frase escrita pelo LLM cita os relatos de origem (`R-xxx`).
5. **Classifica um relato novo** na hora: quadrilha conhecida ou caso novo, com motivo e confiança. Também avisa se o texto bate com um kit de golpe conhecido, sem usar isso pra ligar.
6. **Aponta laranja provável** (conta que recebeu de várias vítimas em poucos dias), sempre pedindo revisão antes de qualquer bloqueio.

O Cooper **não identifica nem acusa ninguém**. Ele aponta ligações com evidência, e quem decide é o analista.

## Resultados

Medidos com `make numeros` nos **20% de teste** (60 relatos), com a extração real do LLM (Gemini 3.5 Flash-Lite):

| | Só chave (hoje) | Busca sem IA (regex) + traços | **Cooper (chave + traços)** |
|---|---|---|---|
| ARI | 0,48 | 0,82 | **0,91** |
| Quadrilhas recuperadas inteiras | 0 de 4 | 2 de 4 | **3 de 4** |
| Ligações falsas | 0 | 0 | **0** |
| Isolados que ficaram sozinhos | 12 de 12 | 12 de 12 | **12 de 12** |

- **Extração** (30 relatos conferidos): 100% das chaves, telefones, links, nomes de atendente, protocolos e roteiros, sem nenhum valor inventado.
- **Relatos ao vivo** ([`dados/ao_vivo.json`](dados/ao_vivo.json)): 5 de 5, incluindo uma quadrilha com o mesmo kit de outra e um isolado com isca.
- **Relatos escritos à mão, com gabarito lacrado** (o teste que vale): o Cooper fez **4 de 12** ligações certas contra **2 de 12** só pela chave, com **0 ligações erradas**. Os detalhes e ressalvas estão [mais abaixo](#teste-com-relatos-escritos-à-mão-kit-do-dia).

**Leia com cuidado:** os traços dos dados sintéticos foram plantados pelo próprio time, então o 0,91 é otimista. A prova honesta é o kit do dia, e nele o ganho é pequeno. O número mais forte é **0 ligações falsas** em todos os testes: o Cooper não junta vítimas de quadrilhas diferentes.

## Como funciona

```
relato ──LLM──> pistas com evidência ──código──> normaliza ──código──> núcleos + união por traços ──LLM──> dossiê com citações
```

1. **Extração (LLM, `backend/app/extracao.py`):** a saída é validada por esquema pydantic, e cada campo traz o trecho de evidência.
2. **Normalização (código, `backend/app/normalizar.py`):**
   - telefone só com dígitos e sem o 55;
   - CPF com 11 dígitos e CNPJ com 14;
   - e-mail e chave aleatória em minúsculas;
   - nomes sem acento e sem título.
3. **Ligação (código, `backend/app/ligar.py`):**
   - **Núcleo (confiança alta):** relatos com a mesma chave Pix ou o mesmo telefone do golpista.
   - **União de núcleos (confiança média):**
     - telefone de contato e link ou perfil (peso 1,0) unem sozinhos, porque são infraestrutura da quadrilha;
     - nome completo do atendente e formato do protocolo (0,5 cada) só unem juntos;
     - primeiro nome, começo do protocolo e frase típica (0,2) nunca unem, porque podem vir de um kit vendido pronto.
   - **Sugestão (confiança baixa):** pares com traços fracos aparecem pra revisão e nunca são unidos.
   - O número que aparece no visor da ligação não liga relatos, porque pode ser falsificado.
   - Um relato solto entra só no grupo com que tem mais traços em comum, pra não virar ponte entre dois grupos.
   - **Modo "só chave"** para nos núcleos; **"chave + traços"** faz a união.
4. **Dossiê (`backend/app/dossie.py`):** vítimas, prejuízo, período, chaves por volume e % de vítimas com 60 anos ou mais são calculados por código. O LLM escreve só o modus operandi e os próximos passos, e toda frase cita os relatos.
5. **Kits de golpe conhecidos (`backend/app/kits.py`):** no relato novo, uma busca aproximada (sem LLM) procura frases e protocolos de um catálogo fictício em [`dados/kits_conhecidos.json`](dados/kits_conhecidos.json) e mostra o kit e o trecho que bateu. Frase de kit é copiada entre quadrilhas, então isso **só informa o analista**: nunca liga casos nem muda grupo, motivo ou confiança.

Os parâmetros da ligação são calibrados **só nos 80% de treino** (`backend/app/calibrar.py`) e salvos em `dados/calibracao.json`. A API só lê esse arquivo.

## Como rodar

Pré-requisitos: Python 3.11+ e Node 20+. O `uv` é opcional (se existir, o `setup` usa). **Não precisa de chave de API.**

```bash
make setup   # cria .venv e instala as dependências do Python e do front
make api     # API em http://localhost:8000 (docs em /docs)
make front   # front em http://localhost:5173
```

**No Windows** (sem `make`), no PowerShell, a partir da pasta do repositório:

```powershell
python -m venv .venv; .venv\Scripts\python -m pip install -r requirements.txt; cd frontend; npm install; cd ..
.venv\Scripts\python -m uvicorn backend.app.main:app --port 8000     # API em http://localhost:8000
cd frontend; npm run dev                                               # em outro terminal: front em http://localhost:5173
```

**Modo sem chave:** os relatos reescritos (`dados/relatos.json` e `cache/reescrita/`), as extrações (`cache/extracao/`) e os dossiês (`cache/dossie/`) estão commitados. Sem `.env`, tudo sai do cache. O relato novo cai na extração por regex.

Pra chamar os modelos de novo, copie `.env.example` para `.env` e preencha `GEMINI_API_KEY` (ou `ANTHROPIC_API_KEY` com `S1_LLM=anthropic`).

Outros comandos:

```bash
make test        # testes (normalização, ligação, métricas, kits)
make metricas    # os dois modos nos 20% de teste, com a extração do gabarito
make numeros     # todos os números deste README, com a extração real do LLM (cache)
```

No Windows, troque `make test` por `.venv\Scripts\python -m pytest -q backend/tests` e `.venv/bin/python` por `.venv\Scripts\python`.

## Teste rápido da demo

1. Abra o site e entre no app. No **Painel**, alterne **"só chave" × "chave + traços"**: 11 grupos pequenos viram 3 quadrilhas inteiras.
2. Abra um grupo, por exemplo "Falsa central — Ricardo Menezes". Ali aparecem os relatos com a evidência grifada, a linha do tempo das contas laranja e o chip "laranja provável". Clique em **Gerar dossiê** e depois numa citação `[R-xxx]`.
3. Em **Relato novo**, cole um relato de [`dados/ao_vivo.json`](dados/ao_vivo.json) ou escreva um com as suas palavras a partir de um [cartão do jurado](docs/cartoes-jurado.md). O resultado mostra o grupo, o motivo e a confiança. Um relato sem traço em comum deve dar "caso novo", e isso também é acerto: o Cooper não inventa ligação.
4. Em **Métricas**, veja os dois modos lado a lado nos 20% de teste.

## Dados sintéticos e gabarito

Os dados são fictícios. A regra foi **primeiro o gabarito, depois o texto**.

- `dados/gerar_gabarito.py` sorteia por código (seed fixa 2811) os fatos de 300 relatos: 4 quadrilhas com 60 relatos cada, e 60 isolados.

  | Quadrilha | Roteiro | Laranjas | Traços plantados |
  |---|---|---|---|
  | A | Falsa central do banco | 5 | nome do atendente, protocolo SEG-NNNNNN, telefone de retorno fixo, frase |
  | B | Falso parente no WhatsApp | 4 | só traços fracos (primeiro nome, frase), de propósito |
  | C | Loja falsa no Instagram | 3 + 1 CNPJ | primeiro nome, perfil e site da loja, frase |
  | D | Falsa central quase igual à A | 4 | nome completo, protocolo 2026/NNNNNN, link do token, WhatsApp; usa a mesma frase da A em 25% dos relatos |

- `dados/reescrever.py` manda os fatos ao LLM, que **só os reescreve** como relato em primeira pessoa. O código confere se cada pista sorteada aparece literalmente no texto. Se faltar, pede de novo e, na última tentativa, completa com uma frase-modelo (1 dos 300).
- Quem decide de qual quadrilha é cada relato é o código, antes de o texto existir. Por isso a avaliação não é "IA corrigindo IA".

Ruído planejado:
- Telefone em 4 grafias, CPF e CNPJ com e sem pontuação, e o nome do recebedor variando.
- Cada traço falta em 30% a 50% dos relatos da quadrilha.
- Uma quadrilha faz vítimas em vários estados, e o banco de destino é sorteado por laranja.
- **10% dos relatos sem chave Pix** (só o telefone).
- **3% com duas transferências** (pontes entre laranjas da mesma quadrilha). Com 5%, o modo "só chave" já chega a ARI 0,90 e o contraste entre os modos some; por isso usamos 3% e declaramos aqui.
- Um terço dos isolados tem uma isca (um nome comum ou a frase de um kit), que não pode ser agrupada.
- A e D têm períodos sobrepostos, então o desempate depende dos traços, não da data. Elas simulam duas quadrilhas que compraram o mesmo kit.

O split 80/20 é estratificado por quadrilha (`dados/split.json`).

**Métricas** (`backend/app/metricas.py`), calculadas por pares de relatos:
- precisão, revocação, F1 e ARI;
- **quadrilha recuperada**: existe um grupo com pureza de 90% ou mais e cobertura de 80% ou mais;
- **ligações falsas**: pares de relatos sem relação no mesmo grupo (o pior erro);
- **isolados sozinhos**: isolados que ficaram fora de qualquer grupo.

## Teste com relatos escritos à mão (kit do dia)

É o teste que vale, porque os traços dos dados sintéticos foram plantados pelo próprio time.

1. **11:43:** `dados/kit_dia/gerar_kit.py` sorteou por código 12 cartões de caso (3 quadrilhas novas, de 4, 3 e 3 cartões, e 2 isolados com isca) e o gabarito. **Só o sha256 do gabarito foi commitado** (`gabarito.sha256`, commit `cec1c57`).
2. Quatro pessoas do time escreveram um relato por cartão, à mão (`dados/kit_dia/relatos/`), sem ver o gabarito.
3. **14:10:** o lacre foi aberto, e o sha256 do `gabarito.json` confere com o do commit `cec1c57`.
4. `dados/kit_dia/avaliar_kit.py` mede o Cooper real (extração com LLM e ligação) contra a busca sem IA (regex).

| 12 relatos à mão | Ligações certas | Ligações erradas | Iscas fora | Quadrilhas inteiras |
|---|---|---|---|---|
| Sem IA, só chave | 2 de 12 | 0 | 2 de 2 | 0 de 3 |
| Sem IA, chave + traços | 4 de 12 | 0 | 2 de 2 | 1 de 3 |
| **Cooper (oficial)** | **4 de 12** | **0** | **2 de 2** | **1 de 3** |
| Cooper, depois da correção #28 | 5 de 12 | 0 | 2 de 2 | 1 de 3 |

Ressalvas declaradas:
- **Correção durante o teste:** com o lacre ainda fechado, encontramos um defeito de leitura (dois links num campo só) e o corrigimos no PR #28. O número oficial é o de **antes** da correção (commit `2e2b07a`). Nada mais na ligação mudou antes da avaliação.
- **Relatos editados:** em K01 e K02, o assistente de IA de quem escreveu corrigiu o nome, o valor e a chave pro que estava no cartão (registrado no PR #18). Sem esses dois relatos, sobram 10: só chave 1 de 7, regex com traços 3 de 7, Cooper oficial 3 de 7 e Cooper depois do #28 4 de 7, sempre com 0 ligações erradas (`resultado_10_sem_edicao.json`).
- **Empate com a regex:** em texto curto e limpo, a regex acha chave e link tão bem quanto o LLM. O LLM ganha quando a pista vem escrita de formas diferentes: nos 30 relatos conferidos, a regex acertou 0% dos nomes de atendente, e o LLM, 100%.
- **Kit antigo:** os 15 relatos de `dados/teste_mao/` ficaram sem avaliação, porque o gabarito original se perdeu e não foi reconstruído.

### Verifique você mesmo

O gabarito foi sorteado por código e lacrado: só o hash dele entrou no git, **antes** de existir qualquer relato escrito à mão. O gabarito nunca é enviado ao LLM.

```bash
git log --format="%h %ad %s" -- dados/kit_dia/gabarito.sha256 dados/kit_dia/relatos/
#   o commit do gabarito.sha256 (cec1c57) vem antes dos commits dos relatos

sha256sum dados/kit_dia/gabarito.json
#   tem de bater com o conteúdo de dados/kit_dia/gabarito.sha256

.venv/bin/python -m dados.kit_dia.avaliar_kit
#   confere o lacre e mede o Cooper contra a busca sem IA
```

No Windows (PowerShell), use `Get-FileHash dados\kit_dia\gabarito.json` no lugar do `sha256sum` (o hash sai em maiúsculas; compare sem diferenciar) e `.venv\Scripts\python` no lugar de `.venv/bin/python`.

## Limitações

- **Dados fictícios.** Nenhum relato real foi usado. Não sabemos ainda se quadrilhas reais repetem telefone, link e atendente na proporção que simulamos; é isso que um piloto precisa medir.
- **Cobertura baixa em texto real.** No kit do dia, o Cooper ligou 4 de 12. A precisão está boa (0 ligações erradas), mas ainda falta muita ligação.
- **Falso parente fica partido.** Esse golpe quase não deixa infraestrutura, e a quadrilha B sai dividida em dois grupos.
- **A confiança é categórica** (alta, média, baixa), e não uma probabilidade calibrada.
- **Erro de extração se propaga.** Um telefone extraído errado num núcleo pode unir dois grupos com confiança alta.
- **Roteiro, data e banco de destino** são extraídos, mas hoje não pesam na ligação.

## Relação com o que já existe

- O **DICT** do Banco Central marca fraude chave por chave. O Cooper diz quais chaves são da mesma quadrilha.
- O **MED** devolve o dinheiro caso a caso. O pedido de MED já traz o relato e a conta, então pode ser a entrada do Cooper; a saída são as outras contas da quadrilha, pra pedir bloqueio antes do dinheiro sair.
- A [Plataforma Tentáculos](https://convergenciadigital.com.br/seguranca/plataforma-tentaculos-une-bancos-a-policia-federal-no-combate-a-fraudes/) (Polícia Federal e Febraban) centraliza as notícias-crime enviadas pelos bancos pra investigação. Pelo que encontramos publicamente, ela parte dos dados registrados pelos bancos; o Cooper parte do texto da vítima e age na hora da contestação. A ideia é complementar, por exemplo mandando quadrilhas já ligadas com dossiê, e não substituir.

## Próximos passos

1. **Piloto** dentro da área de fraude de um banco, sobre as contestações do MED 2.0 que ele já recebe, pra medir em relato real.
2. **Checar a evidência literalmente:** descartar pista cujo trecho não está no texto do relato.
3. **Alerta de ponte:** rebaixar pra revisão a ligação única que uniria dois grupos grandes.
4. **Confiança calibrada:** aprender os pesos com uma árvore de decisão rasa e mostrar a precisão medida de cada nível.
5. **Busca por similaridade** (embeddings) só pra sugerir candidatos ao analista, mantendo a infraestrutura como regra fixa de ligação.
6. **Polícia Civil**, com os boletins de todos os bancos.

## Estrutura do repositório

```
backend/app/contrato.py   formato de cada rota (fonte da verdade; exemplos em mock/)
backend/app/main.py       API FastAPI
backend/app/servico.py    agrupamento → respostas no formato do contrato
backend/app/extracao.py   extração com LLM
backend/app/normalizar.py normalização por código
backend/app/ligar.py      núcleos + união por traços
backend/app/kits.py       kits de golpe conhecidos (só informa)
backend/app/dossie.py     dossiê com citações
backend/app/metricas.py   métricas contra o gabarito
backend/app/calibrar.py   calibração nos 80% de treino
dados/                    gerador, gabarito, relatos, split, calibração, kit do dia
cache/                    reescrita, extração e dossiê (commitados)
frontend/                 Vite + cytoscape
docs/                     contrato das rotas, roteiro do pitch, cartões do jurado
```

## Modelos e ferramentas

- **Gemini 3.5 Flash-Lite** (`gemini-3.5-flash-lite`, Google AI Studio): reescrita dos relatos sintéticos, extração e dossiê.
- **Claude Haiku 5.5** (`claude-haiku-5-5`, API da Anthropic): reserva, com a mesma interface (`S1_LLM=anthropic`).
- **Claude Code**: assistente de código durante o desenvolvimento.
- Bibliotecas: FastAPI, pydantic, networkx, scikit-learn (ARI), rapidfuzz, unidecode, Vite e cytoscape.js.

## Time

Feito na hackathon de 28/11/2026 por:

- **Yan** ([@yanlassis](https://github.com/yanlassis)): repositório, dados, ligação e métricas; apresentou o pitch.
- **Pietro** ([@pietrotoledo](https://github.com/pietrotoledo)): backend e extração.
- **Gregol** ([@gabrielgregol](https://github.com/gabrielgregol)): front-end.
- **Gabre** ([@leitecavalcanti-lab](https://github.com/leitecavalcanti-lab)): front, testes e QA.

Como contribuir: veja [CONTRIBUTING.md](CONTRIBUTING.md).
