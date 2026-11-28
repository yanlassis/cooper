# Como contribuir (fluxo do time)

**Ninguém faz commit direto na `main`.** Todo mundo trabalha numa branch e abre um Pull Request. Quem revisa e aprova é o Yan (P1).

1. Atualize a main e crie sua branch:
   ```bash
   git checkout main && git pull
   git checkout -b <frente>/<tarefa>     # ex.: back/extracao, front/painel, qa/roteiro-demo
   ```
2. Faça commits pequenos e frequentes. O histórico conta para o júri.
3. Envie a branch e abra o PR para a `main`:
   ```bash
   git push -u origin <frente>/<tarefa>
   gh pr create --base main --fill
   ```
4. Avise no grupo. O Yan revisa e faz o merge (squash).
5. Depois do merge: `git checkout main && git pull` e crie uma branch nova para a próxima tarefa.

## Regras

- Prefixos de branch: `back/`, `front/`, `qa/`, `docs/`.
- Um PR por tarefa, pequeno, para a revisão andar rápido.
- Mudou o contrato (`backend/app/contrato.py`)? Rode `python -m mock.gerar_mock`, copie para `frontend/public/mock/`, commite no mesmo PR e avise no grupo.
- Nunca commite o `.env` nem chaves de API.
- Conflito com a main: `git pull --rebase origin main` na sua branch antes de pedir revisão.
