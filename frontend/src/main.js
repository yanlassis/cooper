import './styles/cooper-p4.css'
import { verificarSaude } from './api/cooperApi.js'
import { renderLanding } from './telas/landing.js'
import { renderMetricas } from './telas/metricas.js'
import { renderRelatoNovo } from './telas/relatoNovo.js'

const ROTAS_APP = [
  { id: 'relato-novo', label: 'Relato novo', badge: 'P4' },
  { id: 'metricas', label: 'Métricas', badge: 'P4' },
  { id: 'painel', label: 'Painel e grafo ↗', badge: 'P3' },
]

function simboloCooperSvg() {
  return `
    <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path d="M21 7.5A9.5 9.5 0 1 0 21 20.5" stroke="#0c1424" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="21" cy="7.5" r="2.8" fill="#2a45e0"/>
      <circle cx="21" cy="20.5" r="2.8" fill="#2a45e0"/>
    </svg>
  `
}

function iniciarApp() {
  const root = document.querySelector('#app')
  let saudeTexto = 'Verificando API...'

  const abrirLanding = () => {
    renderLanding(root, {
      onAbrirApp: (rota = 'relato-novo') => abrirFerramenta(rota),
    })
  }

  const abrirFerramenta = (rotaInicial = 'relato-novo', params = {}) => {
    root.innerHTML = `
      <div class="cooper-shell">
        <aside class="cooper-sidebar">
          <button type="button" class="cooper-marca" id="cooper-voltar-landing" title="Voltar para a página inicial">
            ${simboloCooperSvg()}
            <span class="cooper-marca__nome">Cooper</span>
          </button>

          <nav class="cooper-nav" aria-label="Navegação principal">
            ${ROTAS_APP.map(
              (r) => `
              <button type="button" class="cooper-nav__item" data-rota="${r.id}">
                <span>${r.label}</span>
                <span class="cooper-nav__badge">${r.badge}</span>
              </button>
            `
            ).join('')}
          </nav>

          <div class="cooper-sidebar__rodape">
            <div id="cooper-status-api"></div>
            <button type="button" class="cooper-link" id="cooper-ir-landing" style="margin-top: 8px; padding-left: 0;">
              Página inicial
            </button>
          </div>
        </aside>

        <main class="cooper-main" id="cooper-conteudo"></main>
      </div>
    `

    root.querySelector('#cooper-status-api').textContent = saudeTexto
    const conteudo = root.querySelector('#cooper-conteudo')
    const navBotoes = root.querySelectorAll('[data-rota]')

    root.querySelector('#cooper-voltar-landing').addEventListener('click', abrirLanding)
    root.querySelector('#cooper-ir-landing').addEventListener('click', abrirLanding)

    const navegar = (rotaId, navParams = {}) => {
      // o painel e a tela do grupo (P3) são a página /painel, aberta em outra aba
      if (rotaId === 'painel' || rotaId === 'grupo') {
        const destino = navParams.grupoId ? `/painel/grupo/${encodeURIComponent(navParams.grupoId)}` : '/painel'
        window.open(destino, '_blank', 'noopener')
        return
      }

      navBotoes.forEach((b) => {
        b.classList.toggle('is-active', b.getAttribute('data-rota') === rotaId)
      })

      if (rotaId === 'relato-novo') {
        renderRelatoNovo(conteudo, {
          onAbrirGrupo: (grupoId) => navegar('grupo', { grupoId }),
        })
        return
      }

      if (rotaId === 'metricas') {
        renderMetricas(conteudo)
        return
      }

      const titulo = rotaId === 'painel' ? 'Painel e grafo' : `Detalhe do grupo ${navParams.grupoId || ''}`
      conteudo.innerHTML = `
        <div class="cooper-placeholder">
          <h2></h2>
          <p class="cooper-small">Tela em construção pelo P3 (Gregol). Os módulos de <strong>Relato novo</strong>, <strong>Métricas</strong> e <strong>Landing</strong> estão prontos para integração.</p>
        </div>
      `
      conteudo.querySelector('h2').textContent = titulo.trim()
    }

    navBotoes.forEach((btn) => {
      btn.addEventListener('click', () => navegar(btn.getAttribute('data-rota')))
    })

    navegar(rotaInicial, params)
  }

  abrirLanding()

  verificarSaude().then((saude) => {
    if (saude?.ok) {
      const { cache = 0, oraculo = 0 } = saude.extracao || {}
      saudeTexto = `API conectada · extrações: ${cache} LLM, ${oraculo} gabarito`
    } else {
      saudeTexto = 'API offline — análise de relatos indisponível'
    }
    const statusEl = root.querySelector('#cooper-status-api')
    if (statusEl) statusEl.textContent = saudeTexto
  })
}

iniciarApp()
