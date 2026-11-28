import '../../styles/landing.css'
import { buscarGrupos, buscarMetricas, enviarRelato } from '../../api/cooperApi.js'
import { EXEMPLOS_AO_VIVO } from '../../dados/exemplosAoVivo.js'
import { escapeHtml } from '../../escapeHtml.js'
import { criarGrafoHero } from './grafoHero.js'
import { criarInfoGrafo } from './infoGrafo.js'
import { montarMovimento, rolarNumero } from './movimento.js'
import { landingHtml } from './secoes.js'

const brl = (v) =>
  Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const pct = (v) => `${Math.round(Number(v) * 100)}%`
const dec = (v) => Number(v).toFixed(2).replace('.', ',')

const CANAIS = { ligacao: 'ligação', whatsapp: 'WhatsApp', instagram: 'Instagram', site: 'site', sms: 'SMS', telegram: 'Telegram', outro: 'outro' }

let instancia = null

function pistasDaExtracao(ex = {}) {
  const lista = []
  const add = (rotulo, campo) => campo?.valor && lista.push([rotulo, campo.valor])
  ;(ex.chaves_pix || []).forEach((c) => c?.valor && lista.push(['chave Pix', c.valor]))
  ;(ex.telefones_golpista || []).forEach((c) => add('telefone', c))
  add('titular da conta', ex.nome_recebedor)
  add('banco de destino', ex.banco_destino)
  add('valor', ex.valor_total)
  if (ex.canal?.valor) lista.push(['canal', CANAIS[ex.canal.valor] || ex.canal.valor])
  add('atendente', ex.assinatura?.nome_atendente)
  add('protocolo', ex.assinatura?.protocolo)
  add('telefone de retorno', ex.assinatura?.telefone_contato)
  add('perfil ou link', ex.assinatura?.link_perfil)
  return lista
}

function medidor(confianca) {
  const n = { alta: 3, media: 2, média: 2, baixa: 1 }[String(confianca || '').toLowerCase()] || 0
  const rot = { 3: 'confiança alta', 2: 'confiança média', 1: 'confiança baixa' }[n] || 'confiança indefinida'
  return `<span class="lp-conf" aria-hidden="true">${[0, 1, 2]
    .map((i) => `<i class="${i < n ? '' : 'is-vazio'}"></i>`)
    .join('')}</span><span class="lp-conf-txt">${rot}</span>`
}

export async function renderLanding(container, { onAbrirApp }) {
  if (instancia) instancia.destruir()
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  window.scrollTo(0, 0)
  container.innerHTML = landingHtml()
  const root = container.querySelector('.lp')
  const $ = (sel) => root.querySelector(sel)
  const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // --- rede: grafo real, interativo (arrastar + detalhes de relatos e ligações) ---
  let grafo = null
  const onInfo = criarInfoGrafo($('#lp-info'), { fechar: () => grafo?.fecharInfo() })
  const canvas = $('#lp-grafo')
  const limites = () => {
    const c = canvas.getBoundingClientRect()
    const esq = $('.lp-vhero__esq')?.getBoundingClientRect()
    const linha = $('.lp-vhero__dir p')?.getBoundingClientRect()
    if (!esq || !linha || !linha.width) return null
    return { esq: esq.right - c.left, dir: linha.left - c.left }
  }
  grafo = criarGrafoHero(canvas, { reduzido, onInfo, tema: 'claro', regiao: 'centro', limites })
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
      // os fatos estão na primeira dobra (herói): rolam assim que os dados chegam
      Object.entries(fatos).forEach(([k, v]) => rolarNumero(root.querySelector(`[data-fato="${k}"]`), v))
      mov.atualizar()
    })
    .catch(() => {
      $('#lp-grafo').hidden = true
    })

  // --- métricas (GET /metricas) ---
  buscarMetricas()
    .then(({ data, origem }) => {
      const c = data.completo
      const k = data.chave
      const valores = {
        falsas: String(c.ligacoes_falsas),
        quadrilhas: `${c.quadrilhas_recuperadas} de ${c.quadrilhas_total}`,
        revocacao: pct(c.revocacao),
        isolados: `${c.isolados_sozinhos} de ${c.isolados_total}`,
      }
      $('[data-base="quadrilhas"]').textContent = `só pela chave Pix: ${k.quadrilhas_recuperadas} de ${k.quadrilhas_total}`
      $('[data-base="revocacao"]').textContent = `só pela chave Pix: ${pct(k.revocacao)}`
      $('#lp-falsas-txt').textContent =
        Number(c.ligacoes_falsas) === 0
          ? 'Nenhuma vítima foi ligada à quadrilha errada. Golpes com o mesmo roteiro, mas de quadrilhas diferentes, continuaram separados.'
          : 'Ligações que juntaram vítimas de quadrilhas diferentes. Por isso toda ligação passa pela revisão do analista.'
      $('#lp-fonte').textContent =
        `Teste com ${data.n_relatos} relatos simulados, separados antes do ajuste. ` +
        `Índice técnico de agrupamento (ARI): ${dec(c.ari)} com o Cooper, ${dec(k.ari)} só pela chave.` +
        (origem === 'mock' ? ' Resultados de exemplo: o servidor não respondeu.' : '')
      mov.aoEntrar($('.lp-result__grade'), () => {
        Object.entries(valores).forEach(([chave, v]) => rolarNumero(root.querySelector(`[data-roleta="${chave}"]`), v))
      })
    })
    .catch(() => {
      $('#lp-fonte').textContent = 'Não foi possível carregar os resultados agora.'
    })

  // --- teste ao vivo (analisa um relato de exemplo na API) ---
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
      estadoEl.textContent = 'lendo o relato…'
      estadoEl.className = 'm-chip'
      const resumo = exemplo.texto.length > 230 ? `${exemplo.texto.slice(0, 230)}…` : exemplo.texto
      consoleEl.innerHTML = `
        <p class="lp-console__relato">${escapeHtml(resumo)}</p>
        <div class="lp-varredura" aria-hidden="true"><i></i></div>
        <p class="lp-console__passo">Lendo o relato e procurando pistas em comum com as quadrilhas conhecidas…</p>`
      const t0 = performance.now()
      try {
        const { data } = await enviarRelato(exemplo.texto)
        const seg = ((performance.now() - t0) / 1000).toFixed(1).replace('.', ',')
        const pistas = pistasDaExtracao(data.extracao)
        const ligado = Boolean(data.grupo_id)
        estadoEl.textContent = `pronto em ${seg} s`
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
              <strong>${ligado ? `Pertence à quadrilha ${escapeHtml(data.grupo_id)}` : 'Caso novo: nenhuma quadrilha conhecida'}</strong>
              ${ligado ? medidor(data.confianca) : ''}
            </div>
            <p>${ligado ? escapeHtml(data.motivo || '') : 'Nenhuma chave Pix, telefone ou perfil em comum com as quadrilhas conhecidas. O Cooper não força a ligação: o caso segue para análise individual.'}</p>
            <span class="m-chip">${data.extracao_por_regras ? 'lido por regras (IA indisponível)' : 'lido com IA'}</span>
            <p class="lp-veredito__nota">Sugestão para revisão do analista, não uma decisão automática.</p>
          </div>
          ${(data.kits || [])
            .filter((k) => k && k.nome)
            .map(
              (k) => `
          <div class="lp-veredito__nota">
            <p>Kit de golpe conhecido: ${escapeHtml(k.nome)}</p>
            <p>Trecho: “${escapeHtml(k.trecho || '')}” · frase de kit, não liga relatos sozinha</p>
          </div>`
            )
            .join('')}`
      } catch (err) {
        estadoEl.textContent = 'sem resposta'
        estadoEl.className = 'm-chip lp-chip-risco'
        consoleEl.innerHTML =
          '<p class="lp-console__vazio">Não deu para analisar agora: o servidor não respondeu. Tente de novo em alguns segundos.</p>'
      } finally {
        casos.forEach((b) => (b.disabled = false))
      }
    })
  })
}
