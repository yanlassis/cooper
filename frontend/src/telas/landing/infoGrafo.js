// Cartão de detalhes do grafo do hero: aparece ao passar o mouse/tocar num relato, num hub
// (chave, telefone, traço) ou numa ligação. Os detalhes do grupo vêm de GET /grupos/{id},
// buscados uma vez por grupo.
import { buscarDetalheGrupo } from '../../api/cooperApi.js'
import { escapeHtml as e } from '../../escapeHtml.js'

const brl = (v) =>
  v == null ? '' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const dataBr = (d) => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10).split('-').reverse().join('/') : d || '')
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9@.]/g, '')
const corta = (s, n) => (s && s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s || '')

const HUB = { chave: 'Chave Pix em comum', telefone: 'Telefone em comum', traco: 'Pista de reforço' }
const LIGA = { chave: 'mesma chave Pix', telefone: 'mesmo telefone', traco: 'pista de reforço (nome, frase ou protocolo)' }
const CONF = { alta: 'confiança alta', media: 'confiança média', baixa: 'confiança baixa' }

export function criarInfoGrafo(el, { fechar }) {
  const cache = new Map()
  let atual = null

  const detalhe = (gid) => {
    if (!gid) return Promise.resolve(null)
    if (!cache.has(gid)) {
      cache.set(
        gid,
        buscarDetalheGrupo(gid)
          .then((r) => r.data)
          .catch(() =>
            gid === 'G-01'
              ? fetch('/mock/grupo_G-01.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)
              : null
          )
      )
    }
    return cache.get(gid)
  }

  const relatoDe = (d, id) => d?.relatos?.find((r) => r.relato?.id === id) || null

  function linhaRelato(rel) {
    if (!rel) return ''
    const r = rel.relato
    const ex = rel.extracao || {}
    const destino = ex.banco_destino?.valor
    const lugar = [r.municipio, r.uf].filter(Boolean).join('/')
    const resumo = ex.roteiro_resumo?.valor || r.texto
    return `
      <dl class="lp-info__dados">
        ${r.valor != null ? `<div><dt>prejuízo</dt><dd>${e(brl(r.valor))}</dd></div>` : ''}
        ${r.banco_vitima ? `<div><dt>banco da vítima</dt><dd>${e(r.banco_vitima)}</dd></div>` : ''}
        ${destino ? `<div><dt>Pix foi para</dt><dd>${e(destino)}</dd></div>` : ''}
        ${lugar || r.data ? `<div><dt>onde</dt><dd>${e([lugar, dataBr(r.data)].filter(Boolean).join(' · '))}</dd></div>` : ''}
      </dl>
      ${resumo ? `<p class="lp-info__texto">${e(corta(resumo, 150))}</p>` : ''}`
  }

  function conteudo(info, d) {
    const g = info.grupo
    const rodape = g ? `<p class="lp-info__grupo"><span>${e(g.id)}</span>${e(g.rotulo)}</p>` : ''
    const carregando = g && d === undefined ? '<p class="lp-info__carregando">carregando detalhes…</p>' : ''

    if (info.tipo === 'no' && !info.alvo.hub) {
      const n = info.alvo
      if (!n.grupo_id) {
        return `
          <p class="lp-info__tipo">Relato sem quadrilha</p>
          <h3 class="lp-info__tit">${e(n.rotulo || n.id)}</h3>
          <p class="lp-info__texto">Nenhuma chave Pix, telefone ou perfil em comum com outro relato. O Cooper não força a ligação.</p>`
      }
      return `
        <p class="lp-info__tipo">Relato de uma vítima</p>
        <h3 class="lp-info__tit">${e(n.rotulo || n.id)}</h3>
        ${carregando}${linhaRelato(relatoDe(d, n.id))}${rodape}`
    }

    if (info.tipo === 'no') {
      const n = info.alvo
      const ent = d?.entidades?.find((x) => norm(x.valor) === norm(n.rotulo))
      const laranja = n.status === 'laranja_provavel' || ent?.status === 'laranja_provavel'
      return `
        <p class="lp-info__tipo">${e(HUB[n.tipo] || 'Ligação')}</p>
        <h3 class="lp-info__tit lp-info__tit--mono">${e(n.rotulo)}</h3>
        <p class="lp-info__texto">Aparece em ${n.grau} ${n.grau === 1 ? 'relato' : 'relatos'}${g ? ` da quadrilha ${e(g.id)}` : ''}.</p>
        ${laranja ? `<p class="lp-info__alerta">Conta laranja provável${ent?.motivo ? ` · ${e(corta(ent.motivo, 120))}` : ''}</p>` : ''}
        ${carregando}${rodape}`
    }

    // ligação relato → hub
    const a = info.alvo
    const [rel, hub] = a.a.hub ? [a.b, a.a] : [a.a, a.b]
    return `
      <p class="lp-info__tipo">Ligação · ${e(LIGA[a.tipo] || a.tipo)}</p>
      <h3 class="lp-info__tit"><span class="lp-info__mono">${e(rel.rotulo || rel.id)}</span> → <span class="lp-info__mono">${e(corta(hub.rotulo, 28))}</span></h3>
      ${a.confianca ? `<p class="lp-info__conf">${e(CONF[a.confianca] || a.confianca)}</p>` : ''}
      ${carregando}${linhaRelato(relatoDe(d, rel.id))}${rodape}`
  }

  function posicionar(info) {
    const hero = el.parentElement.getBoundingClientRect()
    if (hero.width < 760) {
      el.style.width = 'auto'
      el.style.left = '12px'
      el.style.right = '12px'
      el.style.top = 'auto'
      el.style.bottom = '12px'
      return
    }
    el.style.width = ''
    el.style.right = 'auto'
    el.style.bottom = 'auto'
    const w = el.offsetWidth
    const h = el.offsetHeight
    let x = info.x + 18
    let y = info.y + 18
    if (x + w > hero.width - 12) x = info.x - w - 18
    if (y + h > hero.height - 12) y = hero.height - h - 12
    el.style.left = `${Math.max(12, x)}px`
    el.style.top = `${Math.max(12, y)}px`
  }

  function render(info, d) {
    el.innerHTML = `
      ${info.fixo ? '<button type="button" class="lp-info__fechar" aria-label="Fechar detalhes">×</button>' : ''}
      ${conteudo(info, d)}`
    el.classList.toggle('is-fixo', Boolean(info.fixo))
    el.querySelector('.lp-info__fechar')?.addEventListener('click', fechar)
    posicionar(info)
  }

  return function onInfo(info) {
    atual = info
    if (!info) {
      el.hidden = true
      return
    }
    el.hidden = false
    const gid = info.grupo?.id
    const pronto = gid && cache.has(gid)
    render(info, gid ? (pronto ? null : undefined) : null)
    if (!gid) return
    detalhe(gid).then((d) => {
      if (atual === info || (atual && atual.alvo === info.alvo)) render(atual, d)
    })
  }
}
