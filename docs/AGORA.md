# O que falta até 16:00 (atualizado às 14:40)

Instruções do P1 (Yan). **Agentes de IA de cada um: sigam esta página para a sua pessoa.** Fluxo de PR em [CONTRIBUTING.md](../CONTRIBUTING.md). Antes de começar: `git checkout main && git pull`.

## Marcos

| Hora | O quê |
|---|---|
| **15:15** | **Código congelado.** Depois disso, só PR de texto (README, docs) ou correção crítica aprovada pelo Yan. |
| 15:15–15:40 | Vídeo da demo (Gabre) e teste final da produção (Yan) |
| **15:50** | Formulário enviado (Yan) |
| 15:40–16:00 | Ensaio do pitch, 2 vezes com cronômetro (Yan) |
| **16:00** | Prazo de entrega |

## O que já está pronto (não precisa mexer)

- **Produção:** https://cooper-five-pi.vercel.app, com o front e a API no mesmo deploy. Testada às 14:30:
  - 9 de 9 rotas com 200;
  - extração 100% pelo LLM;
  - relato novo ao vivo 5 de 5;
  - se o LLM falhar, cai na regex.
- **Clone limpo sem `.env`** (14:25):
  - `make setup`, `make test` (22 passando) e `make numeros` funcionam;
  - API e build funcionam;
  - o relato novo funciona sem chave.
- **Números do pitch:** em `docs/pitch.md`. O kit do dia foi medido com o lacre conferido (PR #30).

## Gregol (P3): landing com números reais, até 15:15

`frontend/src/telas/landing/secoes.js`, no bloco "Dossiê da quadrilha" (por volta da linha 205), mostra números do **mock**. O guia exige os números medidos no dia:

| Hoje na landing | Valor real (API, grupo G-03) |
|---|---|
| "Dossiê da quadrilha G-01" | **G-03** |
| 12 relatos | **11** relatos |
| R$ 31.400 | **R$ 32.820** |
| chip "confiança alta" | **confiança média** (a união foi por traços) |
| 3 bancos de destino | 3 (certo) |
| "Pedir bloqueio cautelar das contas laranja pelo MED 2.0" | **"Bloqueio cautelar via MED 2.0, após revisão do analista"** (o Cooper aponta, não acusa) |

Se a landing citar outros números (quadrilhas, ARI, kit), use os de `docs/pitch.md`, "Números de bolso". Depois, um QA rápido das telas na produção.

## Pietro (P2): documento do projeto, até 15:30

É item obrigatório do formulário. Criar **`docs/projeto.md`**, de 1 a 2 páginas, com as seções:
1. **O que é:** uma frase e o problema. Use o README, "O problema".
2. **Impacto:** relatos soltos viram quadrilhas, com o prejuízo somado. Números: 11 grupos no "só chave" viram 3 quadrilhas inteiras e R$ 93 mil agrupados; 0 ligações falsas.
3. **O que é inovador:** ligar pela infraestrutura que a quadrilha repete; o que vem de kit só reforça; evidência em cada pista; números calculados por código.
4. **Aplicação real:** piloto na área de fraude de um banco, sobre as contestações do MED 2.0; depois, a Polícia Civil.
5. **Ferramentas, modelos e APIs:** README, "Modelos, APIs e ferramentas" (Gemini 3.5 Flash-Lite, Claude Haiku 5.5 como reserva, Claude Code, Vercel).
6. **Resultados honestos:** a tabela do kit do dia (README, "Teste com relatos escritos à mão"), com as ressalvas.

Link no README. PR `docs/projeto`.

## Gabre (P4): vídeo da demo, das 15:15 às 15:40

1. Gravar **na produção** (https://cooper-five-pi.vercel.app), seguindo `docs/qa-roteiro-demo.md` e o roteiro de `docs/pitch.md` (0:30–2:00), em 2 a 3 minutos:
   - os dois modos;
   - o grupo do Ricardo Menezes, com a linha do tempo, o chip "laranja provável", o dossiê e a citação;
   - o relato novo V-1 (`dados/ao_vivo.json`);
   - a tela de métricas.
2. Subir o vídeo (YouTube não listado ou Drive com link aberto) e mandar o link ao Yan até 15:45.
3. Deixar o arquivo aberto no notebook de quem apresenta: é o plano B do pitch.

## Yan (P1)

- [ ] Conferir a fonte do "2,26 milhões de estelionatos em 2025, mais de 97% sem chegar à Justiça" antes de pôr no pitch.
- [ ] Decidir os slides (opcionais). Sem slides, apresentar direto no produto.
- [ ] Até 15:50, preencher o **formulário**:
  - Cooper, track Segurança;
  - repositório https://github.com/yanlassis/cooper;
  - demo https://cooper-five-pi.vercel.app;
  - link do vídeo (do Gabre);
  - documento `docs/projeto.md` (do Pietro);
  - slides, se houver.
- [ ] Das 15:40 às 16:00, ensaiar o pitch 2 vezes com cronômetro.
- [ ] O agente do Yan faz o teste final da produção depois de 15:15.

## Agente de revisão de PR

- **A partir de 15:15, não mergear PR que mude código** (`backend/`, `frontend/src/`, `api/`, `vercel.json`, `requirements.txt`) sem um "ok" explícito do Yan no PR. PR de texto (`*.md`, `docs/`) segue normal.
- As regras anteriores continuam valendo:
  - nada de `.env` ou chaves no repositório;
  - o `gabarito.sha256` e os `Kxx.txt` não podem ser alterados;
  - `make test` antes de cada merge.
