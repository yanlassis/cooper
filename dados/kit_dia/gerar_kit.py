"""Kit do dia: cartões de caso para pessoas escreverem relatos à mão, com gabarito LACRADO.

O gabarito é decidido por código ANTES de existir qualquer texto, e só o hash dele vai para o git:
    .venv/bin/python -m dados.kit_dia.gerar_kit
Saída:
    dados/kit_dia/cartoes.md        → vai para o git e para quem escreve (não diz a quadrilha)
    dados/kit_dia/gabarito.sha256   → vai para o git agora (o lacre)
    dados/kit_dia/gabarito.json     → NÃO vai para o git até a avaliação (.gitignore)
Para abrir o lacre: commitar gabarito.json e rodar `sha256sum dados/kit_dia/gabarito.json`;
tem de bater com gabarito.sha256 do commit anterior.

Quem escreve os relatos não abre o gabarito.json.
"""
import hashlib
import json
import random
import secrets
from pathlib import Path

AQUI = Path(__file__).parent

# Três quadrilhas novas (não aparecem nos 300 sintéticos) + isolados com isca.
QUADRILHAS = {
    "X": {  # falsa central: infraestrutura = telefone de retorno; kit = nome + protocolo
        "roteiro": "Alguém ligou dizendo ser da central de segurança do seu banco: havia uma compra suspeita e sua conta "
                   "seria bloqueada. Para 'proteger' o dinheiro, pediu um Pix para uma 'conta segura'.",
        "infra": ("telefone de retorno que ele passou para você ligar se a ligação caísse", "(83) 9 8127-4410"),
        "nome": "Marcelo Fontes",
        "protocolo": "ATD-{n}",
        "frase": "isso é procedimento padrão do banco",
    },
    "Y": {  # loja falsa: infraestrutura = perfil + site; kit = nome da atendente
        "roteiro": "Você viu um anúncio de celular com desconto grande num perfil do Instagram, falou com a atendente "
                   "pelo direct e pagou no Pix. O produto nunca chegou e o perfil parou de responder.",
        "infra": ("perfil da loja no Instagram", "@megaofertas.celulares"),
        "infra2": ("site da loja", "megaofertascelulares.com.br"),
        "nome": "Letícia",
        "frase": "últimas unidades com esse preço",
    },
    "Z": {  # falso investimento: infraestrutura = grupo/WhatsApp do 'gerente'
        "roteiro": "Um 'gerente de investimentos' te adicionou num grupo de WhatsApp prometendo rendimento de 3% ao dia. "
                   "Você fez um primeiro Pix, viu um 'lucro' no painel, e quando quis sacar pediram uma 'taxa de liberação'.",
        "infra": ("WhatsApp do gerente que falava com você", "(47) 9 9634-1082"),
        "infra2": ("site do painel de investimentos", "rendafacil-invest.com"),
        "nome": "Henrique Bastos",
        "frase": "rendimento garantido, sem risco",
    },
}
CIDADES = ["João Pessoa/PB", "Campina Grande/PB", "Natal/RN", "Recife/PE", "Joinville/SC", "Blumenau/SC",
           "Curitiba/PR", "Goiânia/GO", "Belém/PA", "Teresina/PI", "Maceió/AL", "Aracaju/SE"]
BANCOS = ["Nubank", "Inter", "C6 Bank", "PicPay", "Mercado Pago", "PagBank", "Neon", "Banco Pan"]
TITULARES = ["Douglas Pereira Lima", "Kátia Regina Moura", "Wesley Antunes", "Priscila Duarte Nogueira",
             "Anderson Luiz Ramos", "Simone Freitas", "Rogério Batista Cunha", "Elaine Cristina Paes",
             "Fábio Teixeira", "Jaqueline Souto", "Marcos Vinícius Leal", "Tânia Rocha"]


def chave(rng):
    tipo = rng.choice(["email", "aleatoria", "cpf", "telefone"])
    if tipo == "email":
        return f"{rng.choice(['pagamentos', 'financeiro', 'recebe', 'contato'])}.{rng.randint(10, 99)}@{rng.choice(['gmail.com', 'outlook.com'])}"
    if tipo == "aleatoria":
        h = "".join(rng.choice("0123456789abcdef") for _ in range(32))
        return f"{h[:8]}-{h[8:12]}-{h[12:16]}-{h[16:20]}-{h[20:]}"
    if tipo == "cpf":
        d = "".join(str(rng.randint(0, 9)) for _ in range(11))
        return f"{d[:3]}.{d[3:6]}.{d[6:9]}-{d[9:]}"
    return f"({rng.choice(['11', '21', '31', '71'])}) 9{rng.randint(1000, 9999)}-{rng.randint(1000, 9999)}"


def cartao_quadrilha(rng, q, variante):
    c = QUADRILHAS[q]
    det = []
    # variante decide quais traços a vítima lembra (para haver ligação só por infra e só por kit)
    if variante in ("infra", "tudo"):
        det.append(f"{c['infra'][0].capitalize()}: {c['infra'][1]}")
    if "infra2" in c and variante in ("infra2", "tudo"):
        det.append(f"{c['infra2'][0].capitalize()}: {c['infra2'][1]}")
    if variante in ("kit", "tudo") or rng.random() < 0.5:
        det.append(f"Nome que a pessoa usou: {c['nome']}")
    if "protocolo" in c and variante in ("kit", "tudo"):
        det.append(f"Protocolo que ele passou: {c['protocolo'].format(n=rng.randint(100000, 999999))}")
    if rng.random() < 0.6:
        det.append(f'Frase que ficou na sua cabeça: "{c["frase"]}"')
    return c["roteiro"], det


def cartao_isolado(rng, isca):
    roteiros = [
        ("Alguém ligou dizendo ser da central do seu banco e pediu um Pix para 'proteger' sua conta.",
         [f'Nome que a pessoa usou: {isca}', "Telefone que ele passou: (85) 9 9710-3358",
          'Frase que ficou na sua cabeça: "isso é procedimento padrão do banco"']),
        ("Você comprou um videogame num anúncio do Facebook Marketplace, pagou no Pix e o vendedor sumiu.",
         [f"Nome do vendedor: {isca}", "WhatsApp do vendedor: (62) 9 8455-2091"]),
    ]
    return rng.choice(roteiros)


def gerar(seed=None):
    seed = seed if seed is not None else secrets.randbits(32)
    rng = random.Random(seed)
    casos = []
    for q, variantes in {"X": ["infra", "kit", "tudo", "infra"], "Y": ["infra", "infra2", "tudo"],
                         "Z": ["infra", "infra2", "tudo"]}.items():
        for v in variantes:
            roteiro, det = cartao_quadrilha(rng, q, v)
            casos.append((q, roteiro, det))
    for isca in ("Marcelo", "Letícia Santos"):  # isca: nome parecido com X e Y, sem a infraestrutura
        roteiro, det = cartao_isolado(rng, isca)
        casos.append(("isolado", roteiro, list(det)))
    rng.shuffle(casos)
    cartoes, gabarito = [], {}
    for i, (q, roteiro, det) in enumerate(casos):
        cid = f"K{i + 1:02d}"
        valor = round(rng.uniform(250, 4800), 2)
        det = det + [f"Pix de R$ {valor:,.2f}".replace(",", "X").replace(".", ",").replace("X", "."),
                     f"Chave Pix para onde mandou: {chave(rng)}",
                     f"Titular que apareceu: {rng.choice(TITULARES)}, banco {rng.choice(BANCOS)}"]
        rng.shuffle(det)
        cartoes.append({"id": cid, "cidade": rng.choice(CIDADES), "idade": rng.randint(22, 79),
                        "o_que_aconteceu": roteiro, "detalhes": det})
        gabarito[cid] = q
    return cartoes, {"sal": secrets.token_hex(16), "gabarito": gabarito}


def markdown(cartoes):
    linhas = ["# Kit do dia — cartões de caso", "",
              "Escreva **um relato por cartão**, como se você fosse a vítima registrando a contestação no banco.",
              "Use as suas palavras, fora de ordem se quiser. Pode esquecer **um** detalhe. Não copie o cartão inteiro.",
              "Copie números, chaves, nomes e links como estão (é o que a vítima leria no celular).",
              "Não abra `gabarito.json`. Mande cada relato com o id do cartão (ex.: `K03: ...`).", ""]
    for c in cartoes:
        linhas += [f"## {c['id']}", f"Você mora em {c['cidade']} e tem {c['idade']} anos.", "",
                   f"**O que aconteceu:** {c['o_que_aconteceu']}", "", "**O que você lembra:**"]
        linhas += [f"- {d}" for d in c["detalhes"]] + [""]
    return "\n".join(linhas)


if __name__ == "__main__":
    cartoes, gab = gerar()
    bruto = json.dumps(gab, ensure_ascii=False, indent=1, sort_keys=True).encode()
    (AQUI / "gabarito.json").write_bytes(bruto)
    (AQUI / "gabarito.sha256").write_text(hashlib.sha256(bruto).hexdigest() + "  dados/kit_dia/gabarito.json\n")
    (AQUI / "cartoes.md").write_text(markdown(cartoes))
    (AQUI / "cartoes.json").write_text(json.dumps(cartoes, ensure_ascii=False, indent=1))
    print(f"{len(cartoes)} cartões; lacre:", (AQUI / "gabarito.sha256").read_text().split()[0][:16], "…")
