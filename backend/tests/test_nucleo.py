import json
from collections import Counter
from pathlib import Path

from backend.app import normalizar as nz
from backend.app.contrato import Assinatura, Campo, ChavePix, Extracao
from backend.app.ligar import agrupar, ligar_relato_novo
from backend.app.metricas import avaliar

RAIZ = Path(__file__).resolve().parents[2]


def test_quatro_grafias_do_telefone_viram_uma():
    grafias = ["11999998888", "(11) 9 9999-8888", "+55 11 99999-8888", "11 99999 8888"]
    assert {nz.telefone(g) for g in grafias} == {"11999998888"}


def test_cpf_cnpj_email_aleatoria():
    assert nz.chave_pix("cpf", "123.456.789-09") == nz.chave_pix("cpf", "12345678909") == "cpf:12345678909"
    assert nz.chave_pix("cnpj", "30.908.453/0609-21") == "cnpj:30908453060921"
    assert nz.chave_pix("email", "Jose.Silva@Gmail.com") == "email:jose.silva@gmail.com"
    a = "8F3A1B2C-1111-2222-3333-444455556666"
    assert nz.chave_pix("aleatoria", a) == nz.chave_pix(None, a.lower())


def test_nome_link_protocolo():
    assert nz.nome("Dra. Patrícia Albuquerque") == nz.nome("doutora Patricia Albuquerque") == "patricia albuquerque"
    assert nz.nome("Ricardo de Menezes") == "ricardo menezes"
    assert nz.link("@achadinhos.blackfriday") == nz.link("instagram.com/achadinhos.blackfriday")
    assert nz.link("https://www.token-seguranca.net/validar") == nz.link("token-seguranca.net")
    assert nz.protocolo_formato("SEG-482913") == nz.protocolo_formato("SEG-000001")


def _e(rid, chave=None, contato=None, nome=None, proto=None):
    return Extracao(relato_id=rid,
                    chaves_pix=[ChavePix(tipo="email", valor=chave)] if chave else None,
                    assinatura=Assinatura(telefone_contato=Campo(valor=contato) if contato else None,
                                          nome_atendente=Campo(valor=nome) if nome else None,
                                          protocolo=Campo(valor=proto) if proto else None))


def test_infra_une_e_nome_sozinho_nao():
    ex = [_e("R-1", "a@x.com", contato="11 98888-7777"), _e("R-2", "a@x.com"),
          _e("R-3", "b@x.com", contato="(11) 9 8888-7777"), _e("R-4", "b@x.com"),
          _e("R-5", "c@x.com", nome="Ricardo Menezes"), _e("R-6", "c@x.com"),
          _e("R-7", "d@x.com", nome="Ricardo Menezes"), _e("R-8", "d@x.com")]
    ag = agrupar(ex, "completo", {"limiar": 1.0, "frase_similaridade": 85, "min_suporte": 1})
    assert ag.grupo_de["R-1"] == ag.grupo_de["R-3"]          # telefone de contato: une
    assert ag.grupo_de["R-5"] != ag.grupo_de["R-7"]          # só o nome: não une
    chave = agrupar(ex, "chave")
    assert chave.grupo_de["R-1"] != chave.grupo_de["R-3"]


def test_relato_novo_caso_novo_e_grupo():
    ex = [_e("R-1", "a@x.com", contato="11988887777"), _e("R-2", "a@x.com")]
    ag = agrupar(ex, "completo")
    assert ligar_relato_novo(_e("N-1", contato="+55 11 98888-7777"), ag)["grupo_id"] == ag.grupo_de["R-1"]
    assert ligar_relato_novo(_e("N-2", nome="Fulano"), ag)["grupo_id"] is None


def test_metricas_caso_pequeno():
    from backend.app.ligar import Agrupamento
    ag = Agrupamento("x", {"a": "G1", "b": "G1", "c": None, "d": None}, {}, {}, [], [], {})
    m = avaliar(ag, {"a": "A", "b": "A", "c": "A", "d": "iso:d"})
    assert m.precisao == 1.0 and abs(m.revocacao - 1 / 3) < 0.01 and m.isolados_sozinhos == 1


def test_gabarito_A_e_D_separadas_no_teste():
    from dados.oraculo import carregar_gabarito, extracao
    gab = carregar_gabarito()
    sp = json.loads((RAIZ / "dados" / "split.json").read_text())
    por = {f["id"]: f for f in gab["relatos"]}
    ag = agrupar([extracao(por[r]) for r in sp["teste"]], "completo")
    for ms in ag.grupos.values():
        c = Counter(por[m]["quadrilha"] or "iso" for m in ms)
        assert len(c) == 1, f"grupo misturado: {c}"


def test_relatos_ao_vivo_com_regex():
    from backend.app import servico
    from backend.app.regex_base import extrair
    gab = {f["id"]: f["quadrilha"] for f in json.loads((RAIZ / "dados" / "gabarito.json").read_text())["relatos"]}
    ag = servico._ag("completo")
    quad = {g: Counter(gab[m] for m in ms).most_common(1)[0][0] for g, ms in ag.grupos.items()}
    for c in json.loads((RAIZ / "dados" / "ao_vivo.json").read_text()):
        r = servico.ligar_novo(extrair(c["id"], c["texto"]))
        assert (quad.get(r["grupo_id"]) if r["grupo_id"] else None) == c["esperado"], c["id"]


def test_alerta_laranja_janela():
    from types import SimpleNamespace as NS
    from backend.app.alertas import laranjas_provaveis
    from backend.app.ligar import Pistas
    datas = {"R-1": "2026-11-01", "R-2": "2026-11-03", "R-3": "2026-11-07", "R-4": "2026-11-08", "R-5": "2026-11-20"}
    pistas = {r: Pistas(relato_id=r, nucleo={"email:x@y.com"}) for r in datas}
    pistas["R-9"] = Pistas(relato_id="R-9", nucleo={"telefone:11999998888"})
    rel = {r: NS(data=d) for r, d in {**datas, "R-9": "2026-11-01"}.items()}
    al = laranjas_provaveis(pistas, rel)
    assert set(al) == {"email:x@y.com"}                   # telefone nunca vira laranja
    assert al["email:x@y.com"]["vitimas"] == 3           # 01, 03 e 07/11 (7 dias); 08/11 já fica fora


def test_linha_do_tempo_cobre_o_grupo():
    from backend.app import servico
    for g in servico._ag("completo").grupos:
        d = servico.detalhe_grupo(g)
        lt = d.linha_do_tempo
        assert sum(len(p.relatos) for p in lt) == d.grupo.n_relatos
        assert abs(sum(p.prejuizo for p in lt) - d.grupo.prejuizo) < 0.05
        novas = [c for p in lt for c in p.chaves_novas]
        assert len(novas) == len(set(novas))            # cada chave é "nova" uma vez só


def test_nome_completo_vem_da_evidencia():
    from backend.app.ligar import _nome_completo
    assert _nome_completo(Campo(valor="Ricardo", evidencia="Ricardo Menezes")) == "ricardo menezes"
    assert _nome_completo(Campo(valor="Ricardo", evidencia="Ricardo de Menezes")) == "ricardo menezes"
    assert _nome_completo(Campo(valor="Ricardo", evidencia="Ricardo me ligou dizendo")) == "ricardo"
    assert _nome_completo(Campo(valor="Bruna", evidencia="uma moça chamada Bruna")) == "bruna"
    assert _nome_completo(Campo(valor="Patrícia", evidencia="Dra. Patrícia Albuquerque")) == "patricia albuquerque"
    # instituição ou setor depois do nome não é sobrenome
    assert _nome_completo(Campo(valor="Ricardo", evidencia="Ricardo da central do Nubank")) == "ricardo"
    assert _nome_completo(Campo(valor="Carlos", evidencia="era o Carlos do Bradesco")) == "carlos"
    assert _nome_completo(Campo(valor="Ricardo", evidencia="Ricardo Menezes falando da segurança")) == "ricardo menezes"
    assert _nome_completo(Campo(valor="Ricardo", evidencia="ricardo menezes do banco")) == "ricardo menezes"


def test_dossie_em_cache_de_outro_grupo_e_ignorado(tmp_path, monkeypatch):
    # o id G-xx muda quando muda a ligação: cache gerado para outros relatos não pode ser servido
    import json
    from backend.app import dossie
    from backend.app.contrato import Dossie, FraseDossie, SecaoDossie
    monkeypatch.setattr(dossie, "CACHE", tmp_path)
    d = Dossie(grupo_id="G-09", gerado_em="2026-11-28T12:00:00",
               secoes=[SecaoDossie(titulo="Resumo", frases=[FraseDossie(texto="2 vítimas.", citacoes=["R-001", "R-002"])])])
    (tmp_path / "G-09.json").write_text(json.dumps(d.model_dump()), encoding="utf-8")
    assert dossie.ler_cache("G-09", {"R-001", "R-002"}) is not None
    assert dossie.ler_cache("G-09", {"R-001", "R-003"}) is None


def test_campo_com_varios_links():
    assert nz.links("@megaofertas.celulares, megaofertascelulares.com.br") == [
        "perfil:megaofertas.celulares", "site:megaofertascelulares.com.br"]
    assert nz.links("@loja e www.loja.com.br/x") == ["perfil:loja", "site:loja.com.br"]
    assert nz.links("https://token-seguranca.net/validar") == ["site:token-seguranca.net"]
    assert nz.links(None) == []
