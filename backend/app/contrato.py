"""Contrato de dados do Cooper: o formato de cada rota e da extração.

Fechado às 09:40. Mudou algo? Avise no grupo e atualize mock/ junto.
Tudo aceita null: o LLM nem sempre acha cada campo.
"""
from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

Confianca = Literal["alta", "media", "baixa"]
Modo = Literal["chave", "completo"]


# ---------- Relato bruto ----------
class Relato(BaseModel):
    id: str                       # "R-001"
    data: Optional[str] = None    # "2026-10-14"
    municipio: Optional[str] = None
    uf: Optional[str] = None
    valor: Optional[float] = None
    banco_vitima: Optional[str] = None
    idade_vitima: Optional[int] = None
    texto: str


# ---------- Extração (saída do LLM; o P2 produz, o P1 consome) ----------
class Campo(BaseModel):
    valor: Optional[str] = None
    evidencia: Optional[str] = None   # trecho literal do relato


class ChavePix(BaseModel):
    tipo: Optional[Literal["cpf", "cnpj", "email", "telefone", "aleatoria"]] = None
    valor: Optional[str] = None       # bruto, como está no texto
    evidencia: Optional[str] = None


class Assinatura(BaseModel):
    """Traços da quadrilha. Infraestrutura (une sozinho): telefone_contato, link_perfil."""
    nome_atendente: Optional[Campo] = None
    protocolo: Optional[Campo] = None
    link_perfil: Optional[Campo] = None
    telefone_contato: Optional[Campo] = None   # WhatsApp/número que o golpista passa
    frase_tipica: Optional[Campo] = None


class Extracao(BaseModel):
    relato_id: str
    chaves_pix: Optional[list[ChavePix]] = None
    telefones_golpista: Optional[list[Campo]] = None   # número do visor NÃO entra aqui
    nome_recebedor: Optional[Campo] = None
    banco_destino: Optional[Campo] = None
    valor_total: Optional[Campo] = None
    data_fato: Optional[Campo] = None
    canal: Optional[Campo] = None                       # ligacao|whatsapp|instagram|site|sms
    roteiro_tipo: Optional[Campo] = None                # falsa_central|falso_parente|loja_falsa|outro
    roteiro_resumo: Optional[Campo] = None
    sinais: Optional[list[Campo]] = None
    assinatura: Optional[Assinatura] = None
    revisar: bool = False                               # falhou na extração


# ---------- GET /grupos?modo=chave|completo ----------
class No(BaseModel):
    id: str                                   # "R-001" ou "chave:..." / "tel:..."
    tipo: Literal["relato", "chave", "telefone", "traco"]
    rotulo: str
    grupo_id: Optional[str] = None            # null = isolado
    status: Optional[Literal["laranja_provavel"]] = None   # chave com alerta (cor Risco)
    x: float = 0.0                            # posição calculada no backend
    y: float = 0.0


class Aresta(BaseModel):
    origem: str
    destino: str
    tipo: Literal["chave", "telefone", "traco"]   # "traco" = tracejada no front
    confianca: Confianca


class GrupoResumo(BaseModel):
    id: str                       # "G-01"
    rotulo: str                   # "Falsa central — Ricardo Menezes"
    n_relatos: int
    prejuizo: float
    confianca: Confianca
    roteiro_tipo: Optional[str] = None


class NumerosChave(BaseModel):
    relatos: int
    grupos: int
    prejuizo_agrupado: float
    pct_ligados: float            # 0..100
    laranjas_provaveis: int = 0   # chaves com alerta
    fonte: str = "dados sintéticos"


class RespostaGrupos(BaseModel):
    modo: Modo
    numeros: NumerosChave
    grupos: list[GrupoResumo]
    nos: list[No]
    arestas: list[Aresta]


# ---------- GET /grupos/{id} ----------
class Ligacao(BaseModel):
    relato_a: str
    relato_b: str
    tracos: list[str]             # ["telefone_contato: 11999998888", ...]
    motivo: str                   # frase para o analista
    confianca: Confianca


class Entidade(BaseModel):
    tipo: str                     # chave_pix | telefone | nome_atendente | protocolo | link_perfil ...
    valor: str                    # normalizado
    relatos: list[str]
    status: Optional[Literal["laranja_provavel"]] = None   # alerta: muitas vítimas em poucos dias
    motivo: Optional[str] = None


class RelatoNoGrupo(BaseModel):
    relato: Relato
    extracao: Extracao


class ChaveAtiva(BaseModel):
    valor: str                    # chave normalizada
    relatos: list[str]


class PontoTempo(BaseModel):
    """Uma semana do grupo: quantas vítimas, quanto perdido e quais chaves recebiam."""
    inicio: str                   # segunda-feira da semana, "2026-10-05"
    fim: str
    relatos: list[str]
    prejuizo: float
    chaves: list[ChaveAtiva]
    chaves_novas: list[str] = Field(default_factory=list)   # chaves que aparecem pela 1ª vez = troca de laranja


class DetalheGrupo(BaseModel):
    grupo: GrupoResumo
    relatos: list[RelatoNoGrupo]
    entidades: list[Entidade]
    ligacoes: list[Ligacao]
    linha_do_tempo: list[PontoTempo] = Field(default_factory=list)


# ---------- POST /grupos/{id}/dossie ----------
class FraseDossie(BaseModel):
    texto: str
    citacoes: list[str]           # ["R-023", "R-117"]


class SecaoDossie(BaseModel):
    titulo: str                   # "Resumo" | "Modus operandi" | "Chaves e contas" | "Próximos passos"
    frases: list[FraseDossie]


class Dossie(BaseModel):
    grupo_id: str
    secoes: list[SecaoDossie]
    do_cache: bool = False
    gerado_em: Optional[str] = None


# ---------- POST /relatos ----------
class NovoRelato(BaseModel):
    texto: str


class KitEncontrado(BaseModel):
    """Kit de golpe conhecido reconhecido no relato. Só informa: nunca liga relatos."""
    id: str                       # "KIT-01"
    nome: str                     # "Falsa central · procedimento padrão"
    trecho: str                   # trecho do relato que bateu
    pontuacao: float              # 0..100
    nota: str = "frase de kit, não liga relatos sozinha"


class RespostaRelato(BaseModel):
    relato_id: str
    extracao: Extracao
    grupo_id: Optional[str] = None            # null = "nenhum grupo, caso novo"
    motivo: str
    confianca: Optional[Confianca] = None
    tracos: list[str] = Field(default_factory=list)
    extracao_por_regras: bool = False
    kits: list[KitEncontrado] = Field(default_factory=list)   # opcional; vazio = nada a mostrar


# ---------- GET /metricas ----------
class MetricasModo(BaseModel):
    precisao: float
    revocacao: float
    f1: float
    ari: float
    quadrilhas_recuperadas: int
    quadrilhas_total: int
    ligacoes_falsas: int
    isolados_sozinhos: int
    isolados_total: int


class Metricas(BaseModel):
    conjunto: str = "teste (20%)"
    n_relatos: int
    chave: MetricasModo
    completo: MetricasModo
