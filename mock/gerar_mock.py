"""Gera mock/*.json a partir de backend/app/contrato.py (o front usa enquanto a API real não sai).

    .venv/bin/python -m mock.gerar_mock
"""
import json
import math
from pathlib import Path

from backend.app.contrato import (
    Aresta, Assinatura, Campo, ChavePix, DetalheGrupo, Dossie, Entidade, Extracao, FraseDossie,
    GrupoResumo, Ligacao, PontoTempo, ChaveAtiva, Metricas, MetricasModo, No, NumerosChave, Relato, RelatoNoGrupo,
    KitEncontrado, RespostaGrupos, RespostaRelato, SecaoDossie,
)

AQUI = Path(__file__).parent

GRUPOS = [
    GrupoResumo(id="G-01", rotulo="Falsa central — Ricardo Menezes", n_relatos=12, prejuizo=31400.0, confianca="alta", roteiro_tipo="falsa_central"),
    GrupoResumo(id="G-02", rotulo="Loja falsa — Bruna", n_relatos=12, prejuizo=7800.0, confianca="alta", roteiro_tipo="loja_falsa"),
    GrupoResumo(id="G-03", rotulo="Falsa central — Dra. Patrícia Albuquerque", n_relatos=11, prejuizo=27900.0, confianca="media", roteiro_tipo="falsa_central"),
    GrupoResumo(id="G-04", rotulo="Falso parente — Sandro", n_relatos=6, prejuizo=5100.0, confianca="baixa", roteiro_tipo="falso_parente"),
]


def grafo(modo: str) -> RespostaGrupos:
    nos, arestas = [], []
    n = 0
    for gi, g in enumerate(GRUPOS):
        cx, cy = 300 * (gi % 2) + 150, 300 * (gi // 2) + 150
        k = 4 if modo == "completo" else 2
        for j in range(k):
            n += 1
            rid = f"R-{n:03d}"
            ang = 2 * math.pi * j / k
            nos.append(No(id=rid, tipo="relato", rotulo=rid, grupo_id=g.id if modo == "completo" or j < 2 else None,
                          x=cx + 80 * math.cos(ang), y=cy + 80 * math.sin(ang)))
        chave = f"chave:{g.id}"
        nos.append(No(id=chave, tipo="chave", rotulo="11999998888", grupo_id=g.id, x=cx, y=cy,
                      status="laranja_provavel" if gi == 0 else None))
        for no in nos[-k - 1:-1]:
            arestas.append(Aresta(origem=no.id, destino=chave, tipo="chave", confianca="alta"))
        if modo == "completo":
            arestas.append(Aresta(origem=nos[-k - 1].id, destino=nos[-2].id, tipo="traco", confianca="media"))
    for i in range(3):
        n += 1
        nos.append(No(id=f"R-{n:03d}", tipo="relato", rotulo=f"R-{n:03d}", grupo_id=None, x=650, y=100 + 120 * i))
    return RespostaGrupos(
        modo=modo,
        numeros=NumerosChave(relatos=60, grupos=4 if modo == "completo" else 23,
                             prejuizo_agrupado=72200.0 if modo == "completo" else 18300.0,
                             pct_ligados=73.3 if modo == "completo" else 31.7, laranjas_provaveis=1,
                             fonte="60 relatos de teste, dados sintéticos"),
        grupos=GRUPOS if modo == "completo" else GRUPOS[:2],
        nos=nos, arestas=arestas,
    )


TEXTO = ("Recebi uma ligação de um tal Ricardo Menezes dizendo ser da central do meu banco. Ele disse que minha conta "
         "seria bloqueada em 30 minutos e passou o protocolo SEG-482913. Pediu para eu ligar de volta no (11) 9 9999-8888 "
         "e fazer um Pix de R$ 2.300 para a chave jose.silva@gmail.com, titular José Carlos da Silva, no Banco Inter.")

EXTR = Extracao(
    relato_id="R-001",
    chaves_pix=[ChavePix(tipo="email", valor="jose.silva@gmail.com", evidencia="Pix de R$ 2.300 para a chave jose.silva@gmail.com")],
    telefones_golpista=[Campo(valor="(11) 9 9999-8888", evidencia="ligar de volta no (11) 9 9999-8888")],
    nome_recebedor=Campo(valor="José Carlos da Silva", evidencia="titular José Carlos da Silva"),
    banco_destino=Campo(valor="Banco Inter", evidencia="titular José Carlos da Silva, no Banco Inter"),
    valor_total=Campo(valor="2300", evidencia="Pix de R$ 2.300"),
    canal=Campo(valor="ligacao", evidencia="Recebi uma ligação"),
    roteiro_tipo=Campo(valor="falsa_central", evidencia="dizendo ser da central do meu banco"),
    roteiro_resumo=Campo(valor="Falso atendente ameaça bloqueio e pede Pix para 'proteger' a conta", evidencia=None),
    sinais=[Campo(valor="urgência", evidencia="seria bloqueada em 30 minutos")],
    assinatura=Assinatura(
        nome_atendente=Campo(valor="Ricardo Menezes", evidencia="um tal Ricardo Menezes"),
        protocolo=Campo(valor="SEG-482913", evidencia="protocolo SEG-482913"),
        telefone_contato=Campo(valor="(11) 9 9999-8888", evidencia="ligar de volta no (11) 9 9999-8888"),
        frase_tipica=Campo(valor="conta bloqueada em 30 minutos", evidencia="seria bloqueada em 30 minutos"),
    ),
)

REL = Relato(id="R-001", data="2026-10-14", municipio="Campinas", uf="SP", valor=2300.0,
             banco_vitima="Caixa", idade_vitima=67, texto=TEXTO)

DETALHE = DetalheGrupo(
    grupo=GRUPOS[0],
    relatos=[RelatoNoGrupo(relato=REL, extracao=EXTR),
             RelatoNoGrupo(relato=REL.model_copy(update={"id": "R-002"}), extracao=EXTR.model_copy(update={"relato_id": "R-002"}))],
    entidades=[Entidade(tipo="chave_pix", valor="jose.silva@gmail.com", relatos=["R-001", "R-002"], status="laranja_provavel",
                        motivo="Recebeu de 3 vítimas em 4 dias (12/11 a 15/11). Possível laranja: revisar antes de qualquer bloqueio."),
               Entidade(tipo="telefone", valor="11999998888", relatos=["R-001", "R-002"]),
               Entidade(tipo="nome_atendente", valor="ricardo menezes", relatos=["R-001", "R-002"])],
    ligacoes=[Ligacao(relato_a="R-001", relato_b="R-002", tracos=["telefone_contato: 11999998888", "nome_atendente: ricardo menezes"],
                      motivo="Mesmo telefone de retorno e mesmo nome de atendente, com contas laranja diferentes.", confianca="alta")],
    linha_do_tempo=[
        PontoTempo(inicio="2026-10-05", fim="2026-10-11", relatos=["R-001"], prejuizo=2300.0,
                   chaves=[ChaveAtiva(valor="jose.silva@gmail.com", relatos=["R-001"])], chaves_novas=["jose.silva@gmail.com"]),
        PontoTempo(inicio="2026-10-12", fim="2026-10-18", relatos=[], prejuizo=0.0, chaves=[], chaves_novas=[]),
        PontoTempo(inicio="2026-10-19", fim="2026-10-25", relatos=["R-002"], prejuizo=2300.0,
                   chaves=[ChaveAtiva(valor="47105486586", relatos=["R-002"])], chaves_novas=["47105486586"]),
    ],
)

DOSSIE = Dossie(grupo_id="G-01", do_cache=True, gerado_em="2026-11-28T10:00:00", secoes=[
    SecaoDossie(titulo="Resumo", frases=[FraseDossie(texto="12 vítimas, R$ 31.400 de prejuízo entre 01/10 e 14/11/2026.", citacoes=["R-001", "R-002"])]),
    SecaoDossie(titulo="Modus operandi", frases=[FraseDossie(texto="Um falso atendente da central ameaça bloquear a conta em 30 minutos e pede um Pix de 'proteção'.", citacoes=["R-001"])]),
    SecaoDossie(titulo="Chaves e contas", frases=[FraseDossie(texto="jose.silva@gmail.com recebeu de 5 vítimas.", citacoes=["R-001", "R-002"])]),
    SecaoDossie(titulo="Próximos passos", frases=[FraseDossie(texto="Revisar o bloqueio cautelar via MED das chaves ativas.", citacoes=["R-001"])]),
])

RESP_RELATO = RespostaRelato(relato_id="R-NOVO-1", extracao=EXTR.model_copy(update={"relato_id": "R-NOVO-1"}), grupo_id="G-01",
                             motivo="Mesmo telefone de retorno (11999998888) do grupo G-01.", confianca="alta",
                             tracos=["telefone_contato: 11999998888"],
                             kits=[KitEncontrado(id="KIT-01", nome="Falsa central · procedimento padrão",
                                                 trecho="conta bloqueada em 30 minutos", pontuacao=100.0)])

MODO = dict(precisao=0.0, revocacao=0.0, f1=0.0, ari=0.0, quadrilhas_total=4, ligacoes_falsas=0, isolados_total=12)
METRICAS = Metricas(n_relatos=60,
                    chave=MetricasModo(**{**MODO, "precisao": 1.0, "revocacao": 0.21, "f1": 0.35, "ari": 0.54}, quadrilhas_recuperadas=0, isolados_sozinhos=12),
                    completo=MetricasModo(**{**MODO, "precisao": 0.98, "revocacao": 0.95, "f1": 0.96, "ari": 0.95}, quadrilhas_recuperadas=4, isolados_sozinhos=12))


def salvar(nome, modelo):
    (AQUI / nome).write_text(json.dumps(modelo.model_dump(), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    salvar("grupos_chave.json", grafo("chave"))
    salvar("grupos_completo.json", grafo("completo"))
    salvar("grupo_G-01.json", DETALHE)
    salvar("dossie_G-01.json", DOSSIE)
    salvar("relato_novo.json", RESP_RELATO)
    salvar("metricas.json", METRICAS)
    print("mock/ gerado")
