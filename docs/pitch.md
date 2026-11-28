# Pitch: roteiro de 3 minutos (o Yan apresenta)

16:30, 3 min cronometrados + 2 min de perguntas. **Mostrar o produto, não a arquitetura.** Ensaiar duas vezes com cronômetro entre 15:40 e 16:00. Plano B: vídeo da demo aberto no notebook.

Números medidos no dia (`make numeros`, 20% de teste, extração com Gemini 3.5 Flash-Lite). Refazer a medição antes de congelar, às 15:15. `[KIT]` = preencher com `python -m dados.kit_dia.avaliar_kit`.

---

## 0:00–0:30 · Problema

> *(frase de abertura: alguém que caiu num golpe ou que trabalha com fraude. Ex.: "Minha mãe fez um Pix de R$ 1.800 achando que falava com o banco.")*
>
> Em 2025 foram 2,26 milhões de estelionatos no Brasil, e mais de 97% nunca chegaram à Justiça. *(conferir a fonte antes)* Cada golpe parece pequeno e solto. **Não é.**

## 0:30–2:00 · Demo

1. **Painel, modo "só chave"** (é assim que se cruza hoje):
   > Estes são 60 relatos de golpe. Cruzando pela chave Pix, como o banco faz hoje, viram **11 grupos pequenos**, e **nenhuma quadrilha aparece inteira**.
2. **Liga "chave + traços"**: o grafo se reorganiza.
   > Agora o Cooper lê o relato. As mesmas 60 vítimas viram **3 quadrilhas inteiras**, com **R$ 93 mil** de prejuízo agrupado. Elas trocam de laranja toda semana, mas deixam a mesma digital no relato.
3. **Abre "Falsa central — Ricardo Menezes"**: 11 vítimas, R$ 32,8 mil.
   - Mostra a **linha do tempo**: 4 contas laranja diferentes ao longo de 7 semanas, e a mesma quadrilha.
   - Mostra o chip **"laranja provável"**: "recebeu de 3 vítimas em 4 dias. Possível laranja: revisar antes de qualquer bloqueio."
   - **Gerar dossiê** → clica numa citação `[R-xxx]` → o relato abre com a evidência grifada.
4. **Relato novo**: cola o V-1 (`dados/ao_vivo.json`) ou entrega o cartão a um jurado.
   > Conta laranja que nunca apareceu, mas o mesmo telefone de retorno. **"Você é a 12ª vítima deste grupo."** O motivo e a confiança estão na tela.
   - Se o relato do jurado cair em "caso novo" por não ter traço, **também é acerto**: o Cooper não inventa ligação.

## 2:00–2:30 · Como funciona

> O LLM extrai as pistas, cada uma com o trecho de onde saiu. O código liga pela chave e pela **infraestrutura que a quadrilha repete**: o telefone de retorno, o perfil, o link. O que pode vir de um kit vendido pronto, como nome, protocolo e frase, só reforça; nunca liga sozinho. O mais difícil foi separar duas falsas centrais que usam o mesmo kit, e o Cooper separou.

Número da IA (escolher um conforme o `[KIT]`):
- **Bom:** "Em 12 relatos escritos à mão por pessoas que não sabiam de qual quadrilha eram, com o gabarito lacrado antes, o Cooper acertou `[KIT]` de `[KIT]` ligações. A busca sem IA acertou `[KIT]`."
- **Fraco:** "Nos relatos à mão acertamos `[KIT]` de `[KIT]`. É pouco, e mostra o que o piloto precisa medir. Por isso toda ligação passa pelo analista."

## 2:30–3:00 · Próximos passos

> Piloto dentro da área de fraude de um banco, sobre as contestações do MED 2.0 que ele já recebe. Depois, a Polícia Civil, com os boletins de todos os bancos.

---

## Números de bolso (para as perguntas)

| | Só chave (hoje) | Cooper (chave + traços) |
|---|---|---|
| ARI, 20% de teste | 0,48 | 0,91 |
| Quadrilhas inteiras | 0 de 4 | 3 de 4 |
| Ligações falsas | 0 | 0 |
| Isolados que ficaram sozinhos | 12 de 12 | 12 de 12 |
| Relatos à mão (kit do dia) | `[KIT]` | `[KIT]` |

- **Extração (30 relatos conferidos):** 100% das chaves, telefones, nomes e roteiros, sem nenhum valor inventado.
- **Sem IA (regex):** acerta 75% das chaves e 0% dos nomes de atendente.
- **Teste ao vivo:** 5 de 5 (3 quadrilhas, telefone em outra grafia sem chave, isolado com isca).
- **Ponto fraco declarado:** o falso parente quase não deixa infraestrutura e fica partido (9 + 3).
- **Não usar o 0,91 como prova principal:** os traços foram plantados pelo time. A prova é o kit do dia.

As respostas para a banca estão no guia, na seção "Respostas para a banca". As mais prováveis aqui:
- "Não é IA testando IA?" → os fatos são sorteados por código antes do texto, e o gabarito do kit foi lacrado com hash antes de os relatos existirem.
- "E o laranja inocente?" → o Cooper só aponta, e o texto sempre pede revisão antes de bloquear.
