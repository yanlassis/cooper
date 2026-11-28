# cooper

O Cooper lê relatos de vítimas de golpe no Pix, extrai as pistas com o trecho de onde saíram e liga os relatos da mesma quadrilha, mesmo quando ela troca de conta laranja.

Track: Segurança. Projeto feito na hackathon de 28/11/2026.

## Como rodar

```bash
make setup   # cria .venv, instala Python e front
make api     # API em http://localhost:8000 (sem chave, usa cache/)
make front   # front em http://localhost:5173
```

## Como contribuir

Veja [CONTRIBUTING.md](CONTRIBUTING.md): branch por tarefa, PR para a `main`, revisão do Yan.

## Ferramentas de IA usadas

- Claude Code (assistente de código)
- Gemini 3.5 Flash-Lite (extração e dossiê), Claude Haiku 5.5 (reserva)

*Em construção.*
