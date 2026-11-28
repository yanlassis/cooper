import './styles/cooper-p4.css'
import { verificarSaude } from './api/cooperApi.js'
import { renderMetricas } from './telas/metricas.js'
import { renderRelatoNovo } from './telas/relatoNovo.js'

const ROTAS = [
  { id: 'relato-novo', label: 'Relato novo', badge: 'P4' },
  { id: 'metricas', label: 'Métricas', badge: 'P4' },
  { id: 'painel', label: 'Painel e grafo', badge: 'P3' },
  { id: 'grupo', label: 'Detalhe do grupo', badge: 'P3' },
]

function simboloCooperSvg() {
  return `
    <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path d="M21 7.5A9.5 9.5 0 1 0 21 20.5" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="21" cy="7.5" r="2.8" fill="#2A45E0" stroke="#FFFFFF" stroke-width="1.5"/>
      <circle cx="21" cy="20.5" r="2.8" fill="#2A45E0" stroke="#FFFFFF" stroke-width="1.5"/>
    </svg>
  `
}

function iniciarApp() {
  const root = document.querySelector('#app')
  root.innerHTML = `
    <div class="cooper-shell">
      <aside class="cooper-sidebar">
        <div class="cooper-marca">
          ${simboloCooperSvg()}
          <span class="cooper-marca__nome">cooper</span>
        </div>

        <nav class="cooper-nav" aria-label="Navegação principal">
          ${ROTAS.map(
            (r) => `
            <button type="button" class="cooper-nav__item" data-rota="${r.id}">
              <span>${r.label}</span>
              <span class="cooper-nav__badge">${r.badge}</span>
            </button>
          `
          ).join('')}
        </nav>

        <div class="cooper-sidebar__rodape" id="cooper-status-api">
          Verificando API...
        </div>
      </aside>

      <main class="cooper-main" id="cooper-conteudo"></main>
    </div>
  `

  const conteudo = root.querySelector('#cooper-conteudo')
  const navBotoes = root.querySelectorAll('[data-rota]')
  const statusEl = root.querySelector('#cooper-status-api')

  const navegar = (rotaId, params = {}) => {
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

    const titulo = rotaId === 'painel' ? 'Painel e grafo' : `Detalhe do grupo ${params.grupoId || ''}`
    conteudo.innerHTML = `
      <div class="cooper-placeholder">
        <h2></h2>
        <p>Tela em construção pelo P3 (Gregol). As telas de <strong>Relato novo</strong> e <strong>Métricas</strong> (P4) são módulos independentes prontos para integração.</p>
      </div>
    `
    conteudo.querySelector('h2').textContent = titulo.trim()
  }

  navBotoes.forEach((btn) => {
    btn.addEventListener('click', () => navegar(btn.getAttribute('data-rota')))
  })

  navegar('relato-novo')

  verificarSaude().then((saude) => {
    if (saude?.ok) {
      const { cache = 0, oraculo = 0 } = saude.extracao || {}
      statusEl.textContent = `API conectada · extrações: ${cache} LLM, ${oraculo} gabarito`
    } else {
      statusEl.textContent = 'API offline — análise de relatos indisponível'
    }
  })
}

iniciarApp()
