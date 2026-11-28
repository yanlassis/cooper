import '../../styles/landing.css'
import { buscarGrupos, buscarMetricas, enviarRelato, verificarSaude } from '../../api/cooperApi.js'
import { EXEMPLOS_AO_VIVO } from '../../dados/exemplosAoVivo.js'
import { escapeHtml } from '../../escapeHtml.js'
import { criarGrafoHero } from './grafoHero.js'
import { montarMovimento, rolarNumero } from './movimento.js'
import { landingHtml } from './secoes.js'

const brl = (v) =>
  Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const pct = (v) => `${Math.round(Number(v) * 100)}%`
const dec = (v) => Number(v).toFixed(2).replace('.', ',')

let instancia = null

function separarPalavras(el) {
  const palavras = el.textContent.trim().split(/\s+/)
  el.innerHTML = palavras.map((p) => `<span class="lp-palavra">${escapeHtml(p)}</span>`).join(' ')
}

function pistasDaExtracao(ex = {}) {
  const lista = []
  const add = (rotulo, campo) => campo?.valor && lista.push([rotulo, campo.valor])
  ;(ex.chaves_pix || []).forEach((c) => c?.valor && lista.push(['chave Pix', c.valor]))
  ;(ex.telefones_golpista || []).forEach((c) => add('telefone', c))
  add('recebedor', ex.nome_recebedor)
  add('banco', ex.banco_destino)
  add('valor', ex.valor_total)
  add('canal', ex.canal)
  add('atendente', ex.assinatura?.nome_atendente)
  add('protocolo', ex.assinatura?.protocolo)
  add('tel. de retorno', ex.assinatura?.telefone_contato)
  add('perfil', ex.assinatura?.link_perfil)
  return lista
}

function medidor(confianca) {
  const n = { alta: 3, media: 2, média: 2, baixa: 1 }[String(confianca || '').toLowerCase()] || 0
  return `<span class="lp-conf" aria-label="confiança ${escapeHtml(confianca || 'indefinida')}">${[0, 1, 2]
    .map((i) => `<i class="${i < n ? '' : 'is-vazio'}"></i>`)
    .join('')}</span>`
}

export async function renderLanding(container, { onAbrirApp }) {
  if (instancia) instancia.destruir()
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  window.scrollTo(0, 0)
  container.innerHTML = landingHtml()
  const root = container.querySelector('.lp')
  const $ = (sel) => root.querySelector(sel)
  const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  separarPalavras($('#lp-manifesto'))

  // --- hero: grafo real + legenda do grupo em destaque ---
  const grafo = criarGrafoHero($('#lp-grafo'), {
    reduzido,
    onDestaque: (g) => {
      $('#lp-legenda-nome').textContent = `${g.id} · ${g.rotulo}`
      $('#lp-legenda-val').textContent = brl(g.prejuizo)
    },
  })
  const btnPausa = $('#lp-pausa')
  if (reduzido) btnPausa.hidden = true
  btnPausa.addEventListener('click', () => {
    const pausado = grafo.alternarPausa()
    btnPausa.setAttribute('aria-pressed', String(pausado))
    btnPausa.setAttribute('aria-label', pausado ? 'Retomar animação do grafo' : 'Pausar animação do grafo')
    btnPausa.innerHTML = pausado
      ? '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.6v8.8c0 .5.5.8.9.5l6.6-4.4c.4-.2.4-.8 0-1L3.9 1.1C3.5.8 3 1.1 3 1.6z"/></svg>'
      : '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="1.5" width="2.6" height="9" rx="0.8"/><rect x="7.4" y="1.5" width="2.6" height="9" rx="0.8"/></svg>'
  })

  const mov = montarMovimento(root)

  const destruir = () => {
    grafo.destruir()
    mov.destruir()
    instancia = null
  }
  instancia = { destruir }

  root.querySelectorAll('[data-ir-app]').forEach((btn) => {
    btn.addEventListener('click', () => {
      destruir()
      window.scrollTo(0, 0)
      onAbrirApp(btn.getAttribute('data-ir-app'))
    })
  })

  // --- status da API ---
  verificarSaude().then((s) => {
    const ponto = $('#lp-status-ponto')
    const txt = $('#lp-status-txt')
    if (!ponto) return
    ponto.classList.toggle('is-off', !s?.ok)
    txt.textContent = s?.ok ? 'API ao vivo · extração por LLM' : 'API offline · dados de demonstração'
  })

  // --- grafo e fatos do manifesto (GET /grupos) ---
  buscarGrupos('completo')
    .then(({ data }) => {
      grafo.definirDados(data)
      const n = data.numeros || {}
      const fatos = {
        relatos: String(n.relatos ?? (data.nos || []).filter((x) => x.tipo === 'relato').length),
        grupos: String(n.grupos ?? (data.grupos || []).length),
        pct: n.pct_ligados != null ? `${String(n.pct_ligados).replace('.', ',')}%` : '—',
        prejuizo: n.prejuizo_agrupado != null ? brl(n.prejuizo_agrupado) : '—',
      }
      mov.aoEntrar($('#lp-fatos'), () =>
        Object.entries(fatos).forEach(([k, v]) => rolarNumero(root.querySelector(`[data-fato="${k}"]`), v))
      )
      mov.atualizar()
    })
    .catch(() => {
      $('#lp-legenda-nome').textContent = 'Grafo indisponível'
    })

  // --- métricas (GET /metricas) ---
  buscarMetricas()
    .then(({ data, origem }) => {
      const c = data.completo
      const valores = {
        falsas: String(c.ligacoes_falsas),
        precisao: pct(c.precisao),
        revocacao: pct(c.revocacao),
        ari: dec(c.ari),
        quadrilhas: `${c.quadrilhas_recuperadas}/${c.quadrilhas_total}`,
      }
      $('#lp-fonte').textContent = `${data.conjunto} · dados sintéticos${origem === 'mock' ? ' · amostra offline' : ''}`
      $('[data-barra-val="chave"]').textContent = pct(data.chave.revocacao)
      $('[data-barra-val="completo"]').textContent = pct(c.revocacao)
      mov.aoEntrar($('.lp-result__grade'), () => {
        Object.entries(valores).forEach(([k, v]) => rolarNumero(root.querySelector(`[data-roleta="${k}"]`), v))
      })
      mov.aoEntrar($('#lp-compara'), () => {
        $('[data-barra="chave"]').style.width = pct(data.chave.revocacao)
        $('[data-barra="completo"]').style.width = pct(c.revocacao)
      })
    })
    .catch(() => {
      $('#lp-fonte').textContent = 'Métricas indisponíveis no momento.'
    })

  // --- teste ao vivo (POST /relatos) ---
  const consoleEl = $('#lp-console')
  const estadoEl = $('#lp-console-estado')
  const casos = root.querySelectorAll('[data-caso]')
  casos.forEach((btn) => {
    btn.addEventListener('click', async () => {
      const exemplo = EXEMPLOS_AO_VIVO.find((e) => e.id === btn.dataset.caso)
      if (!exemplo) return
      casos.forEach((b) => {
        b.classList.toggle('is-ativo', b === btn)
        b.disabled = true
      })
      estadoEl.textContent = 'enviando…'
      estadoEl.className = 'm-chip'
      const resumo = exemplo.texto.length > 230 ? `${exemplo.texto.slice(0, 230)}…` : exemplo.texto
      consoleEl.innerHTML = `
        <p class="lp-console__relato">${escapeHtml(resumo)}</p>
        <div class="lp-varredura" aria-hidden="true"><i></i></div>
        <p class="lp-console__passo">Extraindo pistas e cruzando infraestrutura…</p>`
      const t0 = performance.now()
      try {
        const { data } = await enviarRelato(exemplo.texto)
        const seg = ((performance.now() - t0) / 1000).toFixed(1).replace('.', ',')
        const pistas = pistasDaExtracao(data.extracao)
        const ligado = Boolean(data.grupo_id)
        estadoEl.textContent = `200 · ${seg} s`
        estadoEl.className = 'm-chip lp-chip-ok'
        consoleEl.innerHTML = `
          <p class="lp-console__relato">${escapeHtml(resumo)}</p>
          <ul class="lp-saida">
            ${pistas
              .map(
                ([r, v], i) =>
                  `<li style="--i:${i}"><span>${escapeHtml(r)}</span><strong>${escapeHtml(v)}</strong></li>`
              )
              .join('') || '<li style="--i:0"><span>pistas</span><strong>nenhuma encontrada</strong></li>'}
          </ul>
          <div class="lp-veredito ${ligado ? 'is-ligado' : ''}" style="--i:${pistas.length}">
            <div class="lp-veredito__topo">
              <strong>${ligado ? `Ligado ao ${escapeHtml(data.grupo_id)}` : 'Caso novo · nenhuma quadrilha'}</strong>
              ${medidor(data.confianca)}
            </div>
            <p>${escapeHtml(data.motivo || 'Sem infraestrutura em comum com os grupos conhecidos.')}</p>
            <span class="m-chip">${data.extracao_por_regras ? 'extração por regras' : 'extração por LLM'}</span>
          </div>`
      } catch (err) {
        estadoEl.textContent = 'erro'
        estadoEl.className = 'm-chip lp-chip-risco'
        consoleEl.innerHTML = `<p class="lp-console__vazio">A API não respondeu agora (${escapeHtml(
          err.message.slice(0, 80)
        )}). Tente de novo em instantes.</p>`
      } finally {
        casos.forEach((b) => (b.disabled = false))
      }
    })
  })
}
