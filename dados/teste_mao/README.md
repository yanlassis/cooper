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

## Resultado

(preencher depois do teste)
