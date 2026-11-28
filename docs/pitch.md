# Pitch: roteiro de 3 minutos (o Yan apresenta)

16:30, 3 min cronometrados + 2 min de perguntas. **Mostrar o produto, não a arquitetura.** Ensaiar duas vezes com cronômetro entre 15:40 e 16:00. Plano B: vídeo da demo aberto no notebook.

Números medidos no dia (`make numeros`, 20% de teste, extração com Gemini 3.5 Flash-Lite). Refazer a medição antes de congelar, às 15:15. Kit do dia medido às 14:10, com o lacre conferido (`dados/kit_dia/`).

---

## 0:00–0:30 · Problema

> *(frase de abertura: alguém que caiu num golpe ou que trabalha com fraude. Ex.: "Minha mãe fez um Pix de R$ 1.800 achando que falava com o banco.")*
>
> Em 2025 foram 2,26 milhões de estelionatos no Brasil, e mais de 97% não viraram nem processo penal. *(Anuário Brasileiro de Segurança Pública 2026: 63,7 mil processos para 2.261.055 boletins)* Cada golpe parece pequeno e solto. **Não é.**
>
> A maioria das soluções tenta parar o golpe antes. Mas esses golpes já aconteceram, e quase nenhum foi investigado. O Cooper trabalha depois: junta as vítimas que o banco vê separadas.

## 0:30–2:00 · Demo

1. **Painel, modo "só chave"** (é assim que se cruza hoje):
   > Estes são 60 relatos de golpe. Cruzando pela chave Pix, como o banco faz hoje, viram **11 grupos pequenos**, e **nenhuma quadrilha aparece inteira**.
2. **Liga "chave + traços"**: o grafo se reorganiza.
   > Agora o Cooper lê o relato. As mesmas 60 vítimas viram **3 quadrilhas inteiras**, com **R$ 93 mil** de prejuízo agrupado. Elas trocam de laranja toda semana, mas deixam a mesma digital no relato. E, nos dados de teste, nenhuma vítima foi ligada à quadrilha errada: zero ligações falsas. Nos relatos escritos à mão também: zero.
3. **Abre "Falsa central — Ricardo Menezes"**: 11 vítimas, R$ 32,8 mil.
   - Mostra a **linha do tempo**: 4 contas laranja diferentes ao longo de 7 semanas, e a mesma quadrilha.
   - Mostra o chip **"laranja provável"**: "recebeu de 3 vítimas em 4 dias. Possível laranja: revisar antes de qualquer bloqueio."
   - **Gerar dossiê** → clica numa citação `[R-xxx]` → o relato abre com a evidência grifada.
4. **Relato novo**: cola o V-1 (`dados/ao_vivo.json`) ou entrega o cartão a um jurado.
   > Conta laranja que nunca apareceu, mas o mesmo telefone de retorno. **"Você é a 12ª vítima deste grupo."** O motivo e a confiança estão na tela.
   - Se o relato do jurado cair em "caso novo" por não ter traço, **também é acerto**: o Cooper não inventa ligação.

## 2:00–2:30 · Como funciona

> O LLM extrai as pistas, cada uma com o trecho de onde saiu. O código liga pela chave e pela **infraestrutura que a quadrilha repete**: o telefone de retorno, o perfil, o link. **A gente não confunde o kit com a quadrilha: roteiro, nome e protocolo podem vir de um kit vendido pronto; o que liga é o telefone, o link e o perfil que a quadrilha repete.** O mais difícil foi separar duas falsas centrais que usam o mesmo kit, e o Cooper separou.

Número da IA (**usar a versão fraca e honesta**, medida às 14:10):
> Testamos com 12 relatos escritos à mão pelo time, com o gabarito lacrado por hash antes de os relatos existirem. Cruzando só pela chave, como se faz hoje, dá **2 de 12** ligações. O Cooper achou **4 de 12**, e **nenhuma ligação errada**: as duas iscas, nome parecido sem a mesma infraestrutura, ficaram de fora. É pouco, e mostra o que o piloto precisa medir, que é se as quadrilhas reais repetem esses traços. Por isso toda ligação passa pelo analista.

Se perguntarem por que o Cooper empatou com a busca sem IA nos relatos à mão:
> Em texto curto e limpo, a regex acha chave e link tão bem quanto o LLM. O LLM ganha quando a pista vem escrita de formas diferentes, como o nome do atendente ou o papel do telefone. Nos 30 relatos conferidos, a regex acertou 0% dos nomes de atendente, e o LLM, 100%. Achamos também um defeito de leitura durante o teste, dois links num campo só. Com ele corrigido, o resultado sobe para 5 de 12, mas o número oficial é o de antes da correção.

Se perguntarem se os relatos à mão foram mexidos:
> Dois dos 12 foram corrigidos pelo assistente de IA de quem escreveu: o K01 no nome, no valor e na chave, e o K02 só no nome. Isso ficou registrado no PR #18. Tirando esses dois, nos 10 que sobram, o Cooper acerta 3 de 7 ligações, contra 1 de 7 só pela chave (a busca sem IA com traços também chega a 3 de 7), e continua sem nenhuma ligação errada.

## 2:30–3:00 · Próximos passos

> Piloto dentro da área de fraude de um banco, sobre as contestações do MED 2.0 que ele já recebe. Depois, a Polícia Civil, com os boletins de todos os bancos.

---

## Números de bolso (para as perguntas)

Número principal para a banca: **0 ligações falsas** (precisão 1,00) nos dados de teste. Atenção: o modo "só chave" também tem 0, então este número mostra que o Cooper **não erra ao juntar**, não que ele junta mais; o ganho está nas quadrilhas inteiras. No kit do dia, escrito à mão, também foram 0 ligações falsas. O ARI fica só para perguntas técnicas.

| | Só chave (hoje) | Cooper (chave + traços) |
|---|---|---|
| ARI, 20% de teste | 0,48 | 0,91 |
| Quadrilhas inteiras | 0 de 4 | 3 de 4 |
| Ligações falsas | 0 | 0 |
| Isolados que ficaram sozinhos | 12 de 12 | 12 de 12 |
| Relatos à mão (kit do dia), ligações certas | 2 de 12 | **4 de 12**, 0 erradas, 2 de 2 iscas fora |

- **Extração (30 relatos conferidos):** 100% das chaves, telefones, nomes e roteiros, sem nenhum valor inventado.
- **Sem IA (regex):** acerta 75% das chaves e 0% dos nomes de atendente.
- **Teste ao vivo:** 5 de 5 (3 quadrilhas, telefone em outra grafia sem chave, isolado com isca).
- **Ponto fraco declarado:** o falso parente quase não deixa infraestrutura e fica partido (9 + 3).
- **Não usar o 0,91 como prova principal:** os traços foram plantados pelo time. A prova é o kit do dia.

As respostas para a banca estão no guia, na seção "Respostas para a banca". As mais prováveis aqui:
- "Não é IA testando IA?" → os fatos são sorteados por código antes do texto, e o gabarito do kit foi lacrado com hash antes de os relatos existirem.
- "O gerar_kit.py está no repositório. Dá para recriar o gabarito rodando ele?" → *(Yan: preparar a resposta, por exemplo se a semente do sorteio ficou fora do git.)*
- "E o laranja inocente?" → o Cooper só aponta, e o texto sempre pede revisão antes de bloquear.
