# Roteiro da Demo & Checklist de QA (P4)

## 1. Roteiro cronometrado do Pitch (3 min + 2 min perguntas)

**Apresentador:** Yan · **Apoio / Demo ao vivo:** Gabre

| Tempo | Bloco | Ação na tela / fala |
|---|---|---|
| `0:00–0:30` | **Problema** | Abertura com impacto: *"Em 2025 foram 2,26 milhões de estelionatos no Brasil, e mais de 97% nunca chegaram à Justiça. Cada golpe parece pequeno e solto. Não é."* |
| `0:30–0:55` | **Demo — Só chave** | Abrir o **Painel** no modo **Só chave Pix**: *"É assim que se vê hoje: 300 golpes, dezenas de casos soltos porque a quadrilha troca de laranja toda semana."* |
| `0:55–1:20` | **Demo — Chave + traços** | Alternar para **Chave + traços**: o grafo se reorganiza nas 4 quadrilhas com o prejuízo somado. *"Elas trocam de laranja, mas deixam a mesma digital no relato."* |
| `1:20–1:40` | **Demo — Grupo & Dossiê** | Clicar na **Quadrilha A (Falsa central)** → clicar em **Gerar dossiê** (instantâneo do cache) → clicar numa citação `[R-xxx]` para mostrar o relato com a evidência grifada. |
| `1:40–2:00` | **Demo — Relato ao vivo** | Abrir **Relato novo** → colar o exemplo `V-1` (ou relato digitado pelo jurado usando o cartão) → clicar em **Analisar relato**. Mostrar o grupo ligado, o motivo, a confiança e as evidências grifadas. *"Você é a 61ª vítima deste grupo."* |
| `2:00–2:30` | **Como funciona + Métricas** | Passar na tela de **Métricas** (Só chave × Chave + traços nos 20% de teste) e explicar: LLM extrai pistas com evidência, código normaliza e liga pela infraestrutura repetida (separando A e D mesmo usando o mesmo kit). |
| `2:30–3:00` | **Próximos passos** | Piloto na área de fraude de um banco sobre as contestações do MED 2.0; depois Polícia Civil cruzando boletins entre bancos. |

---

## 2. Plano B (se algo travar na hora)

1. **Internet lenta / cota de API acabou:** tudo de `/grupos`, `/grupos/{id}`, `/metricas` e `/dossie` já roda 100% do cache local sem chave. Para `/relatos`, manter roteador 4G/5G pronto ou usar o fallback determinístico/regex.
2. **Ordem de corte se o tempo apertar:**
   1. Clique na citação do dossiê
   2. Animação do grafo
   3. Relato livre do jurado (usar botão de exemplo pronto `V-1` na tela)
   4. Vídeo gravado da demo aberto em outra aba do notebook de quem apresenta

---

## 3. Checklist de QA antes de congelar o código (15:15)

- [ ] **Testes automatizados verdes:** `make test`, que roda `test_nucleo.py` e `test_api_qa.py` (no Windows: `.venv\Scripts\python -m pytest -q backend/tests`).
- [ ] **Verificação dos 5 relatos ao vivo:**
  - `.venv/bin/python -m dados.verificar_ao_vivo --extrator regex` → `5/5 certos`
  - `.venv/bin/python -m dados.verificar_ao_vivo --extrator llm` → `5/5 certos` (assim que o P2 plugar a extração real)
- [ ] **API sobe em segundos** (calibração lida de `dados/calibracao.json`, sem erro 500 ao abrir o front).
- [ ] **`GET /metricas`** devolve os dois modos nos 20% de teste e aparece corretamente na tela de **Métricas**.
- [ ] **Tela de Relato Novo** testa com sucesso:
  - `V-1` (Falsa central A, laranja nova) → liga na Quadrilha A
  - `V-2` (Loja falsa C, laranja nova) → liga na Quadrilha C
  - `V-3` (Falsa central D, mesma frase da A) → liga na Quadrilha D (não mistura com A)
  - `V-4` (Só telefone em outra grafia, sem chave) → liga na Quadrilha A
  - `V-5` (Isolado com isca) → retorna **"Nenhum grupo — caso novo"**
- [ ] **Teste de estresse no grafo:** clicar rápido 5x seguidas na alternância *"Só chave × Chave + traços"* sem travar nem duplicar elementos.
- [ ] **Clone limpo sem chave de API:** clonar o repositório numa pasta nova, sem `.env`, rodar só os 3 comandos do `README.md` (`make setup`, `make api`, `make front`) e validar o fluxo completo.
- [ ] **Vídeo de reserva gravado** entre `15:15` e `15:40` (<= 2 min, resolução legível, salvo localmente no notebook do pitch).
- [ ] **Formulário de entrega preenchido** até `15:50`.
