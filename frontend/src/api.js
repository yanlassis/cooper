import { useSyncExternalStore } from 'react'
import * as mock from './mock.js'

// Backend do Yan/Pietro: uvicorn backend.app.main:app --port 8000
const BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'
const FORCE_MOCK = import.meta.env.VITE_USE_MOCK === '1'

let usandoMock = FORCE_MOCK
const subs = new Set()
function setMock(v) {
  if (v !== usandoMock) {
    usandoMock = v
    subs.forEach((f) => f())
  }
}
export function useUsandoMock() {
  return useSyncExternalStore(
    (f) => { subs.add(f); return () => subs.delete(f) },
    () => usandoMock,
  )
}

// POST /relatos e o dossiê esperam o LLM (5-6 s a frio na Vercel, que corta em 30 s)
async function chamar(path, opts, fallback, timeoutMs = 6000) {
  if (FORCE_MOCK && fallback) return fallback()
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(BASE + path, {
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      ...opts,
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    setMock(false)
    return data
  } catch (e) {
    if (!fallback) throw e
    console.warn('[cooper] API indisponível, usando dados de demonstração:', path, e.message)
    setMock(true)
    return fallback()
  } finally {
    clearTimeout(timer)
  }
}

// ---------- NORMALIZADORES ROBUSTOS ----------

function normalizeGrupos(d) {
  if (!d) return null
  const modo = d.modo || 'completo'
  const num = d.numeros || {}
  const rawPct = num.pct_ligados != null ? num.pct_ligados : 0
  const pctNorm = rawPct > 1 ? rawPct / 100 : rawPct
  const totalRelatos = num.relatos || 0

  const gruposList = (d.grupos || []).map((g) => ({
    id: g.id,
    rotulo: g.rotulo,
    n_relatos: g.n_relatos || 0,
    prejuizo: g.prejuizo || 0,
    confianca: g.confianca || 'media',
    roteiro_tipo: g.roteiro_tipo || null,
    periodo: g.periodo || null,
    chaves: g.chaves || 0,
    abre: g.abre || g.id,
  }))

  const nos = (d.nos || []).map((n) => ({
    id: n.id,
    tipo: n.tipo,
    rotulo: n.rotulo || '',
    grupo: n.grupo_id || n.grupo || null,
    grupo_id: n.grupo_id || n.grupo || null,
    status: n.status || null,
    x: n.x != null ? Number(n.x) : 0,
    y: n.y != null ? Number(n.y) : 0,
    novo: !!n.novo,
    iso: n.tipo === 'relato' && !(n.grupo_id || n.grupo),
  }))

  const arestas = (d.arestas || []).map((e) => ({
    de: e.origem || e.de,
    para: e.destino || e.para,
    tipo: e.tipo,
    confianca: e.confianca,
    motivo: e.motivo || '',
    evidencia: e.evidencia || '',
  }))

  const isoladosCount = num.isolados != null
    ? num.isolados
    : nos.filter((n) => n.tipo === 'relato' && !n.grupo).length

  return {
    modo,
    numeros: {
      relatos: totalRelatos,
      grupos: num.grupos != null ? num.grupos : gruposList.length,
      prejuizo_agrupado: num.prejuizo_agrupado || 0,
      pct_ligados: pctNorm,
      isolados: isoladosCount,
      laranjas_provaveis: num.laranjas_provaveis || 0,
      fonte: num.fonte || 'dados sintéticos',
    },
    grupos: gruposList,
    nos,
    arestas,
  }
}

function normalizeGrupo(d) {
  if (!d) return null
  const g = d.grupo || {}

  const relatos = (d.relatos || []).map((item) => {
    if (item.relato) {
      const r = item.relato
      const ex = item.extracao || {}
      const evs = []
      if (ex.chaves_pix) {
        ex.chaves_pix.forEach((k) => { if (k.evidencia) evs.push({ trecho: k.evidencia, tipo: 'chave' }) })
      }
      if (ex.telefones_golpista) {
        ex.telefones_golpista.forEach((t) => { if (t.evidencia) evs.push({ trecho: t.evidencia, tipo: 'telefone' }) })
      }
      if (ex.nome_recebedor?.evidencia) evs.push({ trecho: ex.nome_recebedor.evidencia, tipo: 'nome' })
      if (ex.banco_destino?.evidencia) evs.push({ trecho: ex.banco_destino.evidencia, tipo: 'banco' })
      if (ex.valor_total?.evidencia) evs.push({ trecho: ex.valor_total.evidencia, tipo: 'valor' })
      if (ex.sinais) {
        ex.sinais.forEach((s) => { if (s.evidencia) evs.push({ trecho: s.evidencia, tipo: 'sinal' }) })
      }
      if (ex.assinatura) {
        const ass = ex.assinatura
        if (ass.nome_atendente?.evidencia) evs.push({ trecho: ass.nome_atendente.evidencia, tipo: 'nome' })
        if (ass.protocolo?.evidencia) evs.push({ trecho: ass.protocolo.evidencia, tipo: 'protocolo' })
        if (ass.link_perfil?.evidencia) evs.push({ trecho: ass.link_perfil.evidencia, tipo: 'link' })
        if (ass.telefone_contato?.evidencia) evs.push({ trecho: ass.telefone_contato.evidencia, tipo: 'telefone' })
        if (ass.frase_tipica?.evidencia) evs.push({ trecho: ass.frase_tipica.evidencia, tipo: 'frase' })
      }

      return {
        id: r.id,
        data: r.data || '',
        municipio: r.municipio ? (r.uf ? `${r.municipio} (${r.uf})` : r.municipio) : '',
        valor: r.valor || 0,
        banco_vitima: r.banco_vitima || '',
        idade_vitima: r.idade_vitima,
        texto: r.texto || '',
        evidencias: evs,
      }
    }
    return {
      id: item.id,
      data: item.data || '',
      municipio: item.municipio || '',
      valor: item.valor || 0,
      banco_vitima: item.banco_vitima || '',
      idade_vitima: item.idade_vitima,
      texto: item.texto || '',
      evidencias: item.evidencias || [],
    }
  })

  let periodo = g.periodo
  if (!periodo && relatos.length > 0) {
    const datas = relatos.map((r) => r.data).filter(Boolean).sort()
    if (datas.length > 0) periodo = [datas[0], datas[datas.length - 1]]
  }

  let chaves = []
  let tracos = []
  if (Array.isArray(d.entidades)) {
    d.entidades.forEach((e) => {
      if (e.tipo === 'chave_pix' || e.tipo === 'chave') {
        chaves.push({
          id: e.valor,
          tipo: 'chave Pix',
          valor: e.valor,
          n_relatos: (e.relatos || []).length,
          status: e.status || null,
          motivo: e.motivo || null,
        })
      } else {
        const peso = (e.tipo === 'telefone' || e.tipo === 'telefone_contato' || e.tipo === 'link_perfil') ? 1.0 : 0.5
        tracos.push({
          tipo: e.tipo.replace('_', ' '),
          valor: e.valor,
          n_relatos: (e.relatos || []).length,
          peso,
          status: e.status || null,
          motivo: e.motivo || null,
        })
      }
    })
  } else if (d.entidades) {
    chaves = d.entidades.chaves || []
    tracos = d.entidades.tracos || []
  }

  const ligacoes = (d.ligacoes || []).map((l) => ({
    de: l.origem || l.relato_a || l.de,
    para: l.destino || l.relato_b || l.para,
    motivo: l.motivo || '',
    evidencia: l.evidencia || (l.tracos ? l.tracos.join(', ') : ''),
    confianca: l.confianca || 'media',
    sugestao: !!l.sugestao || l.confianca === 'baixa',
    tracos: l.tracos || [],
  }))

  return {
    grupo: {
      id: g.id,
      rotulo: g.rotulo,
      n_relatos: g.n_relatos || relatos.length,
      prejuizo: g.prejuizo || relatos.reduce((acc, r) => acc + (r.valor || 0), 0),
      periodo: periodo || ['2026-10-01', '2026-11-30'],
      chaves: chaves.length || g.chaves || 1,
      confianca: g.confianca || 'alta',
      roteiro_tipo: g.roteiro_tipo || null,
    },
    entidades: { chaves, tracos },
    ligacoes,
    relatos,
    linha_do_tempo: d.linha_do_tempo || [],
  }
}

function normalizeRelato(res) {
  if (!res) return null
  const grupo = res.grupo_id || res.grupo || null
  let motivos = []
  if (Array.isArray(res.motivos) && res.motivos.length > 0) {
    motivos = res.motivos
  } else if (res.motivo) {
    motivos = [res.motivo]
  } else if (res.tracos && res.tracos.length > 0) {
    motivos = res.tracos
  } else {
    motivos = grupo ? ['Ligado por infraestrutura em comum'] : ['Nenhuma chave ou traço em comum: caso novo']
  }

  return {
    grupo,
    grupo_id: grupo,
    confianca: res.confianca || (grupo ? 'alta' : 'baixa'),
    motivos,
    extracao: res.extracao || null,
    extracao_por_regras: !!res.extracao_por_regras,
    x: res.x,
    y: res.y,
  }
}

function normalizeMetricas(m) {
  if (!m) return null
  const normModo = (mod) => {
    if (!mod) return { precisao: 0, revocacao: 0, f1: 0, ari: 0, quadrilhas: [0, 4], isolados: [0, 12] }
    const quadrilhas = Array.isArray(mod.quadrilhas)
      ? mod.quadrilhas
      : [mod.quadrilhas_recuperadas || 0, mod.quadrilhas_total || 4]
    const isolados = Array.isArray(mod.isolados)
      ? mod.isolados
      : [mod.isolados_sozinhos || 0, mod.isolados_total || 12]
    return {
      precisao: mod.precisao || 0,
      revocacao: mod.revocacao || 0,
      f1: mod.f1 || 0,
      ari: mod.ari || 0,
      quadrilhas,
      isolados,
      ligacoes_falsas: mod.ligacoes_falsas || 0,
    }
  }

  return {
    fonte: m.fonte || 'api',
    conjunto: m.conjunto,
    teste: m.teste || {
      relatos: m.n_relatos || 60,
      descricao: m.conjunto ? `${m.n_relatos || 60} relatos do conjunto de ${m.conjunto}` : '20% de teste (dados sintéticos)',
    },
    chave: normModo(m.chave),
    completo: normModo(m.completo),
    // /metricas não traz o kit do dia; valores medidos às 14:10 com o lacre conferido (docs/pitch.md)
    kit: m.kit || { relatos: 12, ligacoes_certas: 4, ligacoes_total: 12, so_chave: 2, erradas: 0, iscas: '2 de 2' },
  }
}

// ---------- EXPORTAÇÕES DA API ----------

export const getGrupos = async (modo) => {
  const raw = await chamar(`/grupos?modo=${modo}`, {}, () => mock.getGrupos(modo))
  return normalizeGrupos(raw)
}

export const getGrupo = async (id) => {
  const raw = await chamar(`/grupos/${id}`, {}, () => mock.getGrupo(id))
  return normalizeGrupo(raw)
}

export const postDossie = (id) => chamar(`/grupos/${id}/dossie`, { method: 'POST' }, () => mock.postDossie(id), 25000)

export const postRelato = async (texto) => {
  // Sem fallback para o mock: ele tem respostas prontas para os 5 exemplos e grupos (G-A, G-C...)
  // que não existem na API; um "Ligado ao grupo" inventado enganaria na demo. Com VITE_USE_MOCK=1
  // (front sem back) o mock continua valendo.
  const raw = await chamar('/relatos', { method: 'POST', body: JSON.stringify({ texto }) },
    FORCE_MOCK ? () => mock.postRelato(texto) : null, 25000)
  return normalizeRelato(raw)
}

export const getMetricas = async () => {
  const raw = await chamar('/metricas', {}, () => mock.getMetricas())
  return normalizeMetricas(raw)
}

export const EXEMPLOS = mock.EXEMPLOS
export const POS = mock.POS

export const brl = (n) => 'R$ ' + Math.round(n || 0).toLocaleString('pt-BR')
export const pct = (x) => {
  if (x == null) return '—'
  const val = x > 1 ? x : x * 100
  return Math.round(val) + '%'
}
export const dataBR = (iso) => (iso ? iso.split('-').reverse().join('/') : '—')

