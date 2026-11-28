# Teste com relatos escritos à mão

Os 300 relatos de `dados/` saem de um gerador em que o próprio time planta os traços da quadrilha, então o método acerta por construção. Este teste quebra esse círculo: relatos escritos à mão, do jeito que uma vítima escreve, por pessoas do time que **não viram o gabarito**. Elas receberam só um resumo do caso, na voz da vítima.

## Como foi feito

1. Uma pessoa inventou as quadrilhas fictícias e os traços delas, e montou o gabarito em segredo.
2. Outras pessoas escreveram os relatos a partir dos resumos, sem ver o gabarito.
3. O Gemini recebeu **só os relatos**, numa única chamada (`rodar_gemini.py`). O gabarito nunca foi enviado a ele.
4. `avaliar.py` compara com o gabarito o LLM e duas linhas de base sem IA: a regex do repositório (`backend/app/regex_base.py`) ligando só por chave, e a mesma regex com as regras de ligação do produto (`backend/app/ligar.py`).

Todos os dados são fictícios.

## Como rodar (da raiz do repositório)

```bash
python dados/teste_mao/converter.py relatos relatos.txt      # texto do WhatsApp -> relatos_mao.json
python dados/teste_mao/converter.py gabarito gabarito.txt    # -> gabarito.json
python dados/teste_mao/rodar_gemini.py                       # 1 chamada ao Gemini -> grupos_llm.json
python dados/teste_mao/avaliar.py relatos_mao.json gabarito.json grupos_llm.json
```

Sem chave de API, o `avaliar.py` funciona com o `grupos_llm.json` commitado.

## Arquivos

| Arquivo | O que é |
| --- | --- |
| `relatos_whatsapp.txt` | Os relatos como chegaram pelo WhatsApp (versão revisada pelo time) |
| `relatos_mao.json` | Os 15 relatos convertidos (C1, C2, C5–C15, C17, C18; C3, C4 e C16 não foram escritos) |
| `resposta_gemini_N.json` | Resposta completa do Gemini na rodada N: traços com o trecho de prova, ligações e grupos |
| `grupos_llm_N.json` | Só o mapa relato → grupo da rodada N, lido pelo `avaliar.py` |
| `rodadas_temperatura_padrao/` | As 3 primeiras rodadas, com a temperatura padrão do modelo |
| `gabarito.json` | Ainda não chegou |

## Andamento

- Os relatos foram revisados pelo time antes do teste (pontuação, acentos, telefones no formato `(83) 99999-9999`). Texto mais limpo favorece a busca sem IA.
- Modelo: `gemini-3.5-flash-lite`, uma chamada por rodada, com todos os relatos juntos.
- Com a temperatura padrão, as 3 rodadas deram resultados diferentes. Fixamos a temperatura em 0 **antes de ver o gabarito** e rodamos mais 3 vezes: 2 das 3 rodadas saíram idênticas.
- Nas 6 rodadas, os pares C5+C13 e C17+C18 aparecem sempre. O grupo C1+C8+C14 aparece em 3 das 6.

## Resultado

(preencher quando o gabarito chegar: `python dados/teste_mao/avaliar.py relatos_mao.json gabarito.json grupos_llm_1.json grupos_llm_2.json grupos_llm_3.json`)
