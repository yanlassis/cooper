import '../styles/landing-panxo.css'
import { buscarMetricas, enviarRelato } from '../api/cooperApi.js'
import { EXEMPLOS_AO_VIVO } from '../dados/exemplosAoVivo.js'
import { escapeHtml } from '../escapeHtml.js'

const CARDS_INICIAIS = [
  {
    id: 'R-014',
    banco: 'Nubank',
    valor: 'R$ 3.150',
    pista: '(11) 9 0533-0697',
    tipo: 'quadrilha',
    xChave: 6,
    yChave: 12,
    xComp: 8,
    yComp: 10,
  },
  {
    id: 'R-118',
    banco: 'Banco Inter',
    valor: 'R$ 1.800',
    pista: '11 90533 0697 · sem chave',
    tipo: 'quadrilha',
    xChave: 66,
    yChave: 10,
    xComp: 66,
    yComp: 12,
  },
  {
    id: 'R-249',
    banco: 'C6 Bank',
    valor: 'R$ 4.400',
    pista: 'SEG-991042 + retorno',
    tipo: 'quadrilha',
    xChave: 12,
    yChave: 68,
    xComp: 10,
    yComp: 66,
  },
  {
    id: 'R-ISCA',
    banco: 'Banco Pan',
    valor: 'R$ 950',
    pista: 'Isca de kit · caso novo',
    tipo: 'isolado',
    xChave: 70,
    yChave: 68,
    xComp: 72,
    yComp: 68,
  },
]

const TESTE_RAPIDO = [
  { id: 'V-1', label: 'Falsa central (laranja nova)' },
  { id: 'V-2', label: 'Loja falsa Instagram' },
  { id: 'V-5', label: 'Isolado com isca' },
]

function animarNumero(el, alvoFinal, formatar) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduced) {
    el.textContent = formatar(alvoFinal)
    return
  }
  const duracao = 650
  const inicio = performance.now()
  const step = (agora) => {
    const t = Math.min(1, (agora - inicio) / duracao)
    const ease = 1 - Math.pow(1 - t, 3)
    el.textContent = formatar(alvoFinal * ease)
    if (t < 1) requestAnimationFrame(step)
    else el.textContent = formatar(alvoFinal)
  }
  requestAnimationFrame(step)
}

export async function renderLanding(container, { onAbrirApp }) {
  const estado = {
    modo: 'chave',
    interagiu: false,
    injetado: false,
    cards: CARDS_INICIAIS.map((c) => ({ ...c, x: c.xChave, y: c.yChave })),
  }

  container.innerHTML = `
    <div class="px-landing">
      <header class="px-nav">
        <div class="px-nav__inner">
          <a href="#topo" class="px-brand">
            <span class="px-brand__word">cooper</span>
            <span class="px-live-dot" title="Sistema ativo"></span>
          </a>

          <nav class="px-nav__links" aria-label="Navegação principal">
            <a href="#canvas-vivo">Canvas ao vivo</a>
            <a href="#metricas-sec">Métricas</a>
            <a href="#teste-rapido">Testar relato</a>
          </nav>

          <button type="button" class="px-btn-fill-sm" data-ir-app="relato-novo">
            Abrir ferramenta
          </button>
        </div>
      </header>

      <section class="px-hero" id="topo">
        <div class="px-container">
          <div class="px-hero__center px-reveal is-visible">
            <div class="px-eyebrow">ORQUESTRAÇÃO DE INVESTIGAÇÃO · PIX & MED 2.0</div>
            <h1 class="px-display">Relatos soltos.<br />Uma quadrilha.</h1>
            <p class="px-hero__lead">
              Trocam de conta laranja toda semana. O Cooper lê o relato da vítima e conecta os casos em tempo real pela infraestrutura que elas repetem.
            </p>
            <div class="px-hero__ctas">
              <button type="button" class="px-btn-fill" data-ir-app="relato-novo">Testar relato ao vivo</button>
              <button type="button" class="px-btn-ghost" data-ir-app="metricas">Ver métricas</button>
            </div>
          </div>

          <div class="px-canvas-frame px-reveal is-visible" id="canvas-vivo">
            <div class="px-canvas-top">
              <span class="px-canvas-status" id="px-canvas-status">
                Modo só chave · 4 casos desconectados
              </span>
              <span class="px-canvas-hint">Arraste os cartões no canvas</span>
            </div>

            <div class="px-spatial-canvas" id="px-spatial-canvas">
              <svg class="px-wires-svg" id="px-wires-svg" aria-hidden="true"></svg>

              <div class="px-hub-node is-hidden" id="px-hub-node">
                <span class="px-hub-node__eyebrow">INFRAESTRUTURA · G-01</span>
                <strong>11905330697</strong>
                <span class="px-hub-node__meta" id="px-hub-meta">3 bancos ligados · R$ 9.350</span>
              </div>

              <div id="px-cards-layer"></div>
            </div>

            <div class="px-dock" role="toolbar" aria-label="Controles do canvas">
              <div class="px-seg">
                <button type="button" class="px-seg__btn is-active" data-canvas-modo="chave">Só chave Pix</button>
                <button type="button" class="px-seg__btn" data-canvas-modo="completo">Chave + traços</button>
              </div>
              <button type="button" class="px-dock-action" id="px-btn-injetar">
                + Simular relato novo
              </button>
            </div>
          </div>
        </div>
      </section>

      <section class="px-section px-reveal" id="metricas-sec">
        <div class="px-container">
          <div class="px-sec-head">
            <div class="px-eyebrow">CONJUNTO DE TESTE (20% FORA DA CALIBRAÇÃO)</div>
            <h2 class="px-heading-lg">Precisão auditável, sem caixa-preta.</h2>
          </div>

          <div class="px-stats-grid">
            <article class="px-stat-dark">
              <h3 class="px-stat-dark__title">Mesmo kit de golpe. Quadrilhas separadas.</h3>
              <p class="px-stat-dark__sub">
                Infraestrutura une sozinha; frase e nome só reforçam — mantendo
                <span class="px-stat-dark__hi" id="px-stat-falsas">0 ligações falsas</span>.
              </p>
            </article>

            <article class="px-stat-cell">
              <span class="px-stat-cell__label">Quadrilhas recuperadas</span>
              <strong class="px-stat-cell__num" id="px-stat-quad">—</strong>
              <span class="px-stat-cell__sub" id="px-stat-quad-sub">Chave + traços</span>
            </article>

            <article class="px-stat-cell">
              <span class="px-stat-cell__label">ARI no teste</span>
              <strong class="px-stat-cell__num" id="px-stat-ari">—</strong>
              <span class="px-stat-cell__sub" id="px-stat-ari-sub">vs. só chave Pix</span>
            </article>

            <article class="px-stat-cell">
              <span class="px-stat-cell__label">Isolados preservados</span>
              <strong class="px-stat-cell__num" id="px-stat-iso">—</strong>
              <span class="px-stat-cell__sub">Incluindo iscas de kit</span>
            </article>
          </div>
        </div>
      </section>

      <section class="px-section px-reveal" id="teste-rapido">
        <div class="px-container">
          <div class="px-spectrum-cta">
            <div class="px-spectrum-cta__card">
              <div class="px-cta-top">
                <div>
                  <div class="px-eyebrow">EXPERIMENTE EM 1 CLIQUE</div>
                  <h2 class="px-heading">Envie um relato com conta laranja inédita.</h2>
                </div>
                <button type="button" class="px-btn-orange" data-ir-app="relato-novo">
                  Abrir tela completa →
                </button>
              </div>

              <div class="px-quick-pills" role="group" aria-label="Casos de teste rápido">
                ${TESTE_RAPIDO.map(
                  (t) => `<button type="button" class="px-filter-pill" data-quick-id="${t.id}">${t.label}</button>`
                ).join('')}
              </div>

              <div class="px-quick-out" id="px-quick-out">
                <span class="px-quick-placeholder">Clique em um caso acima para consultar POST /relatos ao vivo.</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  `

  // --- 1. Canvas espacial interativo com cartões arrastáveis e fios Bezier ao vivo ---
  const canvasEl = container.querySelector('#px-spatial-canvas')
  const wiresSvg = container.querySelector('#px-wires-svg')
  const hubEl = container.querySelector('#px-hub-node')
  const hubMetaEl = container.querySelector('#px-hub-meta')
  const cardsLayer = container.querySelector('#px-cards-layer')
  const statusEl = container.querySelector('#px-canvas-status')
  const modoBtns = container.querySelectorAll('[data-canvas-modo]')
  const btnInjetar = container.querySelector('#px-btn-injetar')

  const svgNS = 'http://www.w3.org/2000/svg'
  const cardDomMap = new Map()

  const desenharFios = () => {
    wiresSvg.innerHTML = ''
    if (estado.modo !== 'completo') return

    const cRect = canvasEl.getBoundingClientRect()
    const hRect = hubEl.getBoundingClientRect()
    const hx = hRect.left - cRect.left + hRect.width / 2
    const hy = hRect.top - cRect.top + hRect.height / 2

    estado.cards.forEach((card) => {
      if (card.tipo !== 'quadrilha') return
      const el = cardDomMap.get(card.id)
      if (!el) return
      const r = el.getBoundingClientRect()
      const cx = r.left - cRect.left + r.width / 2
      const cy = r.top - cRect.top + r.height / 2

      const midX = (cx + hx) / 2
      const d = `M ${cx} ${cy} C ${midX} ${cy}, ${midX} ${hy}, ${hx} ${hy}`

      const path = document.createElementNS(svgNS, 'path')
      path.setAttribute('d', d)
      path.setAttribute('class', card.novo ? 'px-wire px-wire--novo' : 'px-wire')
      wiresSvg.appendChild(path)
    })
  }

  const montarCard = (card) => {
    const el = document.createElement('div')
    el.className = `px-node-card ${card.tipo === 'isolado' ? 'is-iso' : ''} ${card.novo ? 'is-novo' : ''}`
    el.style.left = `${card.x}%`
    el.style.top = `${card.y}%`
    el.innerHTML = `
      <div class="px-node-card__top">
        <span class="px-node-card__id">${card.id}</span>
        <span class="px-node-card__banco">${card.banco}</span>
      </div>
      <div class="px-node-card__pista">${card.pista}</div>
      <div class="px-node-card__foot">
        <strong>${card.valor}</strong>
        <span class="px-node-badge">${card.tipo === 'isolado' ? 'Caso novo' : 'Infra'}</span>
      </div>
    `

    // Arraste suave (Pointer Events) com redesenho dos fios em tempo real
    let arrastando = false
    let offsetX = 0
    let offsetY = 0

    el.addEventListener('pointerdown', (e) => {
      arrastando = true
      estado.interagiu = true
      el.setPointerCapture(e.pointerId)
      el.classList.add('is-dragging')
      const r = el.getBoundingClientRect()
      offsetX = e.clientX - r.left
      offsetY = e.clientY - r.top
    })

    el.addEventListener('pointermove', (e) => {
      if (!arrastando) return
      const cRect = canvasEl.getBoundingClientRect()
      const maxX = cRect.width - el.offsetWidth
      const maxY = cRect.height - el.offsetHeight
      const px = Math.max(8, Math.min(maxX - 8, e.clientX - cRect.left - offsetX))
      const py = Math.max(8, Math.min(maxY - 8, e.clientY - cRect.top - offsetY))
      card.x = (px / cRect.width) * 100
      card.y = (py / cRect.height) * 100
      el.style.left = `${card.x}%`
      el.style.top = `${card.y}%`
      desenharFios()
    })

    const pararArraste = () => {
      if (!arrastando) return
      arrastando = false
      el.classList.remove('is-dragging')
      desenharFios()
    }
    el.addEventListener('pointerup', pararArraste)
    el.addEventListener('pointercancel', pararArraste)

    cardsLayer.appendChild(el)
    cardDomMap.set(card.id, el)
  }

  estado.cards.forEach(montarCard)

  const aplicarModo = (modo) => {
    estado.modo = modo
    const completo = modo === 'completo'
    modoBtns.forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-canvas-modo') === modo))
    hubEl.classList.toggle('is-hidden', !completo)

    estado.cards.forEach((card) => {
      const el = cardDomMap.get(card.id)
      if (!el) return
      card.x = completo ? card.xComp : card.xChave
      card.y = completo ? card.yComp : card.yChave
      el.style.left = `${card.x}%`
      el.style.top = `${card.y}%`
      el.classList.toggle('is-linked', completo && card.tipo === 'quadrilha')
    })

    const nQuad = estado.cards.filter((c) => c.tipo === 'quadrilha').length
    statusEl.textContent = completo
      ? `Chave + traços · ${nQuad} relatos conectados à Quadrilha G-01 · 1 isolado preservado`
      : `Modo só chave · ${estado.cards.length} casos desconectados`
    statusEl.classList.toggle('is-active', completo)

    // Redesenha fios durante e após a transição CSS
    requestAnimationFrame(desenharFios)
    setTimeout(desenharFios, 240)
    setTimeout(desenharFios, 520)
  }

  modoBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      estado.interagiu = true
      aplicarModo(btn.getAttribute('data-canvas-modo'))
    })
  })

  btnInjetar.addEventListener('click', () => {
    estado.interagiu = true
    if (estado.injetado) return
    estado.injetado = true
    btnInjetar.disabled = true
    btnInjetar.textContent = 'Relato R-NOVO conectado ✓'

    const novoCard = {
      id: 'R-NOVO',
      banco: 'Santander',
      valor: 'R$ 2.900',
      pista: 'Laranja nova · +55 11 90533-0697',
      tipo: 'quadrilha',
      novo: true,
      xChave: 38,
      yChave: 74,
      xComp: 38,
      yComp: 74,
      x: 38,
      y: 74,
    }
    estado.cards.push(novoCard)
    montarCard(novoCard)
    hubMetaEl.textContent = '4 bancos ligados · R$ 12.250'
    aplicarModo('completo')
  })

  const onResize = () => desenharFios()
  window.addEventListener('resize', onResize)

  aplicarModo('chave')

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!reduced) {
    setTimeout(() => {
      if (!estado.interagiu && document.body.contains(container)) {
        aplicarModo('completo')
      }
    }, 1500)
  }

  // --- 2. Teste rápido 1-clique (POST /relatos) ---
  const quickOut = container.querySelector('#px-quick-out')
  const quickBtns = container.querySelectorAll('[data-quick-id]')

  quickBtns.forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-quick-id')
      const exemplo = EXEMPLOS_AO_VIVO.find((e) => e.id === id)
      if (!exemplo) return

      quickBtns.forEach((b) => b.classList.toggle('is-active', b === btn))
      quickOut.innerHTML = `<span class="px-scanning">Extraindo pistas e cruzando infraestrutura...</span>`

      try {
        const { data } = await enviarRelato(exemplo.texto)
        const ligado = Boolean(data.grupo_id)
        const traco = (data.tracos && data.tracos[0]) || 'Sem infraestrutura em comum'
        quickOut.innerHTML = `
          <div class="px-quick-res">
            <span class="px-signal-pill ${ligado ? 'px-signal-pill--violet' : 'px-signal-pill--mint'}">
              ${ligado ? `Grupo ${escapeHtml(data.grupo_id)}` : 'Caso novo (isolado)'}
            </span>
            <span class="px-quick-motivo">${escapeHtml(data.motivo)}</span>
            <span class="px-quick-traco">${escapeHtml(traco)}</span>
          </div>
        `
      } catch {
        quickOut.innerHTML = `<span class="px-quick-placeholder">API indisponível no momento.</span>`
      }
    })
  })

  // --- 3. Scroll reveal ---
  const reveals = container.querySelectorAll('.px-reveal')
  if (reduced || typeof IntersectionObserver === 'undefined') {
    reveals.forEach((el) => el.classList.add('is-visible'))
  } else {
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            obs.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.14 }
    )
    reveals.forEach((el) => obs.observe(el))
  }

  container.querySelectorAll('[data-ir-app]').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.removeEventListener('resize', onResize)
      onAbrirApp(btn.getAttribute('data-ir-app'))
    })
  })

  // --- 4. Métricas reais ---
  try {
    const { data } = await buscarMetricas()
    const qRec = data.completo.quadrilhas_recuperadas
    const qTot = data.completo.quadrilhas_total
    const ari = Number(data.completo.ari)
    const iso = data.completo.isolados_sozinhos
    const isoTot = data.completo.isolados_total

    animarNumero(container.querySelector('#px-stat-quad'), qRec, (v) => `${Math.round(v)}/${qTot}`)
    animarNumero(container.querySelector('#px-stat-ari'), ari, (v) => v.toFixed(2).replace('.', ','))
    animarNumero(container.querySelector('#px-stat-iso'), iso, (v) => `${Math.round(v)}/${isoTot}`)

    container.querySelector('#px-stat-quad-sub').textContent =
      `Só chave: ${data.chave.quadrilhas_recuperadas}/${qTot} · ${data.n_relatos} relatos (${data.conjunto})`
    container.querySelector('#px-stat-ari-sub').textContent =
      `Só chave: ${Number(data.chave.ari).toFixed(2).replace('.', ',')} (dados sintéticos)`
    container.querySelector('#px-stat-falsas').textContent = `${data.completo.ligacoes_falsas} ligações falsas`
  } catch {
    container.querySelector('#px-stat-quad-sub').textContent = 'Métricas indisponíveis'
  }
}
