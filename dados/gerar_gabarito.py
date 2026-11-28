"""Gera o gabarito: os FATOS de cada relato são sorteados por código (seed fixa).

O LLM só reescreve esses fatos como narrativa (dados/reescrever.py), então quem decide
de qual quadrilha é cada relato é este arquivo, antes de o texto existir.

    .venv/bin/python -m dados.gerar_gabarito
Saída: dados/gabarito.json e dados/split.json (80% treino / 20% teste, estratificado).
"""
from __future__ import annotations

import json
import random
from datetime import date, timedelta
from pathlib import Path

SEED = 2811
AQUI = Path(__file__).parent
N_POR_QUADRILHA = 60
N_ISOLADOS = 60
PCT_SEM_CHAVE = 0.10
PCT_DUAS_TRANSF = 0.03     # pontes; com 5% o "só chave" vai a ARI 0,90 (declarado no README)

MUNICIPIOS = [  # (município, UF, DDD)
    ("São Paulo", "SP", "11"), ("Campinas", "SP", "19"), ("Santos", "SP", "13"), ("Ribeirão Preto", "SP", "16"),
    ("Rio de Janeiro", "RJ", "21"), ("Niterói", "RJ", "21"), ("Belo Horizonte", "MG", "31"), ("Uberlândia", "MG", "34"),
    ("Curitiba", "PR", "41"), ("Londrina", "PR", "43"), ("Porto Alegre", "RS", "51"), ("Florianópolis", "SC", "48"),
    ("Salvador", "BA", "71"), ("Recife", "PE", "81"), ("Fortaleza", "CE", "85"), ("Belém", "PA", "91"),
    ("Manaus", "AM", "92"), ("Goiânia", "GO", "62"), ("Brasília", "DF", "61"), ("Natal", "RN", "84"),
    ("São Luís", "MA", "98"), ("Campo Grande", "MS", "67"), ("Cuiabá", "MT", "65"), ("Vitória", "ES", "27"),
]
BANCOS = ["Nubank", "Itaú", "Bradesco", "Banco do Brasil", "Caixa", "Santander", "Inter", "C6 Bank",
          "PicPay", "Mercado Pago", "PagBank", "Sicredi", "Neon", "Banco Pan"]
PRIMEIROS = ["José", "Maria", "Ana", "João", "Antônio", "Francisco", "Carlos", "Paulo", "Pedro", "Lucas", "Luiz",
             "Marcos", "Gabriel", "Rafael", "Daniel", "Juliana", "Fernanda", "Adriana", "Camila", "Aline", "Bruno",
             "Diego", "Vanessa", "Tatiane", "Rodrigo", "Leandro", "Eduarda", "Thiago", "Larissa", "Wellington"]
SOBRENOMES = ["Silva", "Santos", "Oliveira", "Souza", "Rodrigues", "Ferreira", "Alves", "Pereira", "Lima", "Gomes",
              "Costa", "Ribeiro", "Martins", "Carvalho", "Almeida", "Lopes", "Soares", "Vieira", "Barbosa", "Rocha"]
DOMINIOS = ["gmail.com", "hotmail.com", "outlook.com", "yahoo.com.br", "bol.com.br"]

# ---------- as quadrilhas (tabela do guia) ----------
QUADRILHAS = {
    "A": dict(roteiro="falsa_central", canal="ligacao", laranjas=5, valor=(800, 5000), ddd="11",
              periodo=(date(2026, 10, 1), date(2026, 11, 15)), idade=(45, 84)),
    "B": dict(roteiro="falso_parente", canal="whatsapp", laranjas=4, valor=(300, 2000), ddd="62",
              periodo=(date(2026, 10, 1), date(2026, 11, 30)), idade=(50, 88)),
    "C": dict(roteiro="loja_falsa", canal="instagram", laranjas=3, valor=(150, 1200), ddd="81",
              periodo=(date(2026, 11, 1), date(2026, 11, 30)), idade=(18, 60)),
    "D": dict(roteiro="falsa_central", canal="ligacao", laranjas=4, valor=(800, 5000), ddd="21",
              periodo=(date(2026, 10, 20), date(2026, 11, 30)), idade=(40, 84)),
}
ROTEIROS_ISOLADOS = ["falsa_central", "falso_parente", "loja_falsa", "falso_investimento", "falso_emprego",
                     "falso_boleto", "falso_aluguel", "falso_leilao"]


def presente(rng) -> bool:
    """Cada traço falta em 30% a 50% dos relatos da quadrilha."""
    return rng.random() >= rng.uniform(0.30, 0.50)


# ---------- grafias (ruído obrigatório) ----------
def celular(rng, ddd: str) -> str:
    return ddd + "9" + "".join(str(rng.randint(0, 9)) for _ in range(8))


def grafia_tel(rng, tel: str) -> str:
    ddd, n = tel[:2], tel[2:]
    return rng.choice([
        f"{ddd}{n}",
        f"({ddd}) {n[0]} {n[1:5]}-{n[5:]}",
        f"+55 {ddd} {n[:5]}-{n[5:]}",
        f"{ddd} {n[:5]} {n[5:]}",
    ])


def gerar_cpf(rng) -> str:
    return "".join(str(rng.randint(0, 9)) for _ in range(11))


def grafia_cpf(rng, cpf: str) -> str:
    return rng.choice([cpf, f"{cpf[:3]}.{cpf[3:6]}.{cpf[6:9]}-{cpf[9:]}"])


def gerar_cnpj(rng) -> str:
    return "".join(str(rng.randint(0, 9)) for _ in range(14))


def grafia_cnpj(rng, c: str) -> str:
    return rng.choice([c, f"{c[:2]}.{c[2:5]}.{c[5:8]}/{c[8:12]}-{c[12:]}"])


def aleatoria(rng) -> str:
    h = "".join(rng.choice("0123456789abcdef") for _ in range(32))
    return f"{h[:8]}-{h[8:12]}-{h[12:16]}-{h[16:20]}-{h[20:]}"


def grafia_nome(rng, nome: str) -> str:
    partes = nome.split()
    op = rng.random()
    if op < 0.45:
        return nome
    if op < 0.65:  # sem acento
        from unidecode import unidecode
        return unidecode(nome)
    if op < 0.85 and len(partes) >= 3:  # "Jose C. Silva"
        return f"{partes[0]} {partes[1][0]}. {partes[-1]}"
    return nome.upper() if op < 0.93 else f"{partes[0]} {partes[-1]}"


def pessoa(rng) -> str:
    meio = rng.choice(["Carlos", "Aparecida", "Eduardo", "Cristina", "Henrique", "de Jesus", "da Silva", "Augusto"])
    return f"{rng.choice(PRIMEIROS)} {meio} {rng.choice(SOBRENOMES)}"


def nova_laranja(rng, lid: str, tipo_chave: str | None = None, cnpj: bool = False) -> dict:
    nome = pessoa(rng)
    cpf = gerar_cpf(rng)
    tipo = tipo_chave or rng.choice(["cpf", "telefone", "email", "aleatoria"])
    if cnpj:
        tipo, valor = "cnpj", gerar_cnpj(rng)
        nome = rng.choice(["Achadinhos BF Comércio Ltda", "AchadinhosBF Comércio Ltda"])
    elif tipo == "cpf":
        valor = cpf
    elif tipo == "telefone":
        valor = celular(rng, rng.choice(MUNICIPIOS)[2])
    elif tipo == "email":
        from unidecode import unidecode
        p = unidecode(nome).lower().split()
        valor = f"{p[0]}.{p[-1]}{rng.randint(1, 99)}@{rng.choice(DOMINIOS)}"
    else:
        valor = aleatoria(rng)
    return dict(id=lid, nome=nome, cpf=cpf, chave_tipo=tipo, chave=valor, banco=rng.choice(BANCOS))


def grafia_chave(rng, tipo: str, valor: str) -> str:
    if tipo == "cpf":
        return grafia_cpf(rng, valor)
    if tipo == "cnpj":
        return grafia_cnpj(rng, valor)
    if tipo == "telefone":
        return grafia_tel(rng, valor)
    if tipo == "email":
        return valor if rng.random() < 0.7 else valor.capitalize()
    return valor if rng.random() < 0.8 else valor.upper()


def data_no_periodo(rng, ini: date, fim: date) -> date:
    return ini + timedelta(days=rng.randint(0, (fim - ini).days))


# ---------- traços plantados por quadrilha ----------
def tracos_quadrilha(rng, q: str, infra: dict) -> dict:
    t = dict(nome_atendente=None, protocolo=None, link_perfil=None, telefone_contato=None, frase_tipica=None)
    if q == "A":
        if presente(rng):
            t["nome_atendente"] = rng.choice(["Ricardo Menezes", "Ricardo Menezes", "Ricardo de Menezes", "Ricardo"])
        if presente(rng):
            t["protocolo"] = f"SEG-{rng.randint(0, 999999):06d}"
        if presente(rng):
            t["telefone_contato"] = grafia_tel(rng, infra["A_retorno"])
        if presente(rng):
            t["frase_tipica"] = rng.choice(["sua conta será bloqueada em 30 minutos", "conta bloqueada em 30 minutos",
                                            "em 30 minutos a conta seria bloqueada"])
    elif q == "B":
        if presente(rng):
            t["nome_atendente"] = "Sandro"
        if presente(rng):
            t["frase_tipica"] = rng.choice(["meu celular caiu na água", "o celular caiu na água", "deixei o celular cair na água"])
    elif q == "C":
        if presente(rng):
            t["nome_atendente"] = "Bruna"
        if presente(rng):
            t["link_perfil"] = rng.choice(["@achadinhos.blackfriday", "@achadinhos.blackfriday", "achadinhosbf.com.br",
                                           "www.achadinhosbf.com.br", "instagram.com/achadinhos.blackfriday"])
        if presente(rng):
            t["frase_tipica"] = rng.choice(["frete grátis até meia-noite", "frete grátis só até meia noite"])
    elif q == "D":
        if presente(rng):
            t["nome_atendente"] = rng.choice(["Dra. Patrícia Albuquerque", "Patrícia Albuquerque", "doutora Patrícia Albuquerque", "Patrícia"])
        if presente(rng):
            t["protocolo"] = f"2026/{rng.randint(0, 999999):06d}"
        if presente(rng):
            t["link_perfil"] = rng.choice(["token-seguranca.net/validar", "https://token-seguranca.net/validar",
                                           "www.token-seguranca.net"])
        if presente(rng):
            t["telefone_contato"] = grafia_tel(rng, infra["D_whatsapp"])
        if rng.random() < 0.25:  # mesmo kit da A: frase não pode unir
            t["frase_tipica"] = "conta bloqueada em 30 minutos"
    return t


ISCAS = [
    ("nome_atendente", "Patrícia"), ("nome_atendente", "Ricardo Souza"), ("nome_atendente", "Ricardo"),
    ("frase_tipica", "conta bloqueada em 30 minutos"), ("frase_tipica", "meu celular caiu na água"),
    ("frase_tipica", "frete grátis até meia-noite"), ("nome_atendente", "Bruna"),
]


def gerar() -> tuple[list[dict], dict]:
    rng = random.Random(SEED)
    infra = {"A_retorno": celular(rng, "11"), "D_whatsapp": celular(rng, "21")}
    laranjas = {}
    for q, cfg in QUADRILHAS.items():
        ls = [nova_laranja(rng, f"{q}-L{i + 1}") for i in range(cfg["laranjas"])]
        if q == "C":
            ls.append(nova_laranja(rng, "C-L4", cnpj=True))
        laranjas[q] = ls
    # B: cada laranja vem com um WhatsApp novo (o "filho" troca de número) → só traço fraco
    b_whats = {l["id"]: celular(rng, "62") for l in laranjas["B"]}

    fatos = []
    for q, cfg in QUADRILHAS.items():
        datas = sorted(data_no_periodo(rng, *cfg["periodo"]) for _ in range(N_POR_QUADRILHA))
        dias = (cfg["periodo"][1] - cfg["periodo"][0]).days + 1
        ls = laranjas[q]
        for d in datas:
            # laranja da semana: troca conforme o período avança
            idx = min(len(ls) - 1, (d - cfg["periodo"][0]).days * len(ls) // dias)
            if q == "C" and rng.random() < 0.2:
                idx = len(ls) - 1  # a conta CNPJ da loja aparece ao longo do mês
            lar = ls[idx]
            mun = rng.choice(MUNICIPIOS)
            f = dict(quadrilha=q, roteiro_tipo=cfg["roteiro"], canal=cfg["canal"], data=d.isoformat(),
                     municipio=mun[0], uf=mun[1], banco_vitima=rng.choice(BANCOS),
                     idade_vitima=rng.randint(*cfg["idade"]),
                     valor=round(rng.uniform(*cfg["valor"]), 2), laranjas=[lar["id"]],
                     tracos=tracos_quadrilha(rng, q, infra))
            # telefone que liga (WhatsApp que mandou mensagem) e número do visor (falsificável, não liga)
            f["telefone_golpista"] = None
            f["telefone_visor"] = None
            if q == "A":
                f["telefone_visor"] = grafia_tel(rng, celular(rng, mun[2])) if rng.random() < 0.5 else None
            elif q == "D":
                f["telefone_visor"] = grafia_tel(rng, celular(rng, mun[2])) if rng.random() < 0.4 else None
            elif q == "B":
                f["telefone_golpista"] = grafia_tel(rng, b_whats[lar["id"]]) if presente(rng) else None
            fatos.append(f)

    for i in range(N_ISOLADOS):
        mun = rng.choice(MUNICIPIOS)
        lar = nova_laranja(rng, f"I-L{i + 1}")
        roteiro = rng.choice(ROTEIROS_ISOLADOS)
        canal = {"falsa_central": "ligacao", "falso_parente": "whatsapp", "loja_falsa": "instagram"}.get(
            roteiro, rng.choice(["whatsapp", "site", "sms", "instagram"]))
        t = dict(nome_atendente=None, protocolo=None, link_perfil=None, telefone_contato=None, frase_tipica=None)
        isca = None
        if i % 3 == 0:  # um terço com isca
            campo, val = rng.choice(ISCAS)
            t[campo] = val
            isca = val
        if rng.random() < 0.3:
            t["nome_atendente"] = t["nome_atendente"] or pessoa(rng).split()[0]
        if rng.random() < 0.3:
            t["telefone_contato"] = grafia_tel(rng, celular(rng, mun[2]))
        laranjas.setdefault("I", []).append(lar)
        fatos.append(dict(quadrilha=None, roteiro_tipo=roteiro, canal=canal,
                          data=data_no_periodo(rng, date(2026, 10, 1), date(2026, 11, 30)).isoformat(),
                          municipio=mun[0], uf=mun[1], banco_vitima=rng.choice(BANCOS),
                          idade_vitima=rng.randint(18, 85), valor=round(rng.uniform(100, 6000), 2),
                          laranjas=[lar["id"]], tracos=t, isca=isca,
                          telefone_golpista=grafia_tel(rng, celular(rng, mun[2])) if canal == "whatsapp" else None,
                          telefone_visor=None))

    # ids embaralhados, para a quadrilha não sair na ordem
    rng.shuffle(fatos)
    idx_laranja = {l["id"]: l for ls in laranjas.values() for l in ls}
    n = len(fatos)
    sem_chave = set(rng.sample(range(n), round(n * PCT_SEM_CHAVE)))
    com_quadrilha = [k for k in range(n) if fatos[k]["quadrilha"] and k not in sem_chave]
    duas = set(rng.sample(com_quadrilha, round(n * PCT_DUAS_TRANSF)))
    for k, f in enumerate(fatos):
        f["id"] = f"R-{k + 1:03d}"
        f.setdefault("isca", None)
        if k in duas:  # segunda transferência para outro laranja da mesma quadrilha (ponte)
            outros = [l["id"] for l in laranjas[f["quadrilha"]] if l["id"] != f["laranjas"][0]]
            f["laranjas"].append(rng.choice(outros))
        transf = []
        for j, lid in enumerate(f["laranjas"]):
            lar = idx_laranja[lid]
            v = f["valor"] if len(f["laranjas"]) == 1 else round(f["valor"] * (0.6 if j == 0 else 0.4), 2)
            transf.append(dict(laranja=lid, valor=v, banco_destino=lar["banco"],
                               recebedor=grafia_nome(rng, lar["nome"]),
                               chave_tipo=None if k in sem_chave else lar["chave_tipo"],
                               chave=None if k in sem_chave else grafia_chave(rng, lar["chave_tipo"], lar["chave"]),
                               chave_norm=None if k in sem_chave else lar["chave"]))
        f["transferencias"] = transf
        # 10% sem chave: a vítima só lembra do telefone
        if k in sem_chave and not f["telefone_golpista"] and not f["tracos"]["telefone_contato"]:
            tel = infra["A_retorno"] if f["quadrilha"] == "A" else infra["D_whatsapp"] if f["quadrilha"] == "D" else None
            if tel:
                f["tracos"]["telefone_contato"] = grafia_tel(rng, tel)
            elif f["quadrilha"] == "B":
                f["telefone_golpista"] = grafia_tel(rng, b_whats[f["laranjas"][0]])
    return fatos, {"infra": infra, "laranjas": idx_laranja}


def split(fatos: list[dict]) -> dict:
    rng = random.Random(SEED + 1)
    treino, teste = [], []
    for q in ["A", "B", "C", "D", None]:
        ids = [f["id"] for f in fatos if f["quadrilha"] == q]
        rng.shuffle(ids)
        corte = round(len(ids) * 0.2)
        teste += ids[:corte]
        treino += ids[corte:]
    return {"treino": sorted(treino), "teste": sorted(teste)}


if __name__ == "__main__":
    fatos, extra = gerar()
    (AQUI / "gabarito.json").write_text(json.dumps({"seed": SEED, "relatos": fatos, **extra}, ensure_ascii=False, indent=1))
    sp = split(fatos)
    (AQUI / "split.json").write_text(json.dumps(sp, indent=1))
    from collections import Counter
    print("relatos:", len(fatos), Counter(f["quadrilha"] or "isolado" for f in fatos))
    print("treino/teste:", len(sp["treino"]), len(sp["teste"]))
    print("sem chave:", sum(1 for f in fatos if f["transferencias"][0]["chave"] is None),
          "duas transf:", sum(1 for f in fatos if len(f["transferencias"]) > 1),
          "iscas:", sum(1 for f in fatos if f["isca"]))
