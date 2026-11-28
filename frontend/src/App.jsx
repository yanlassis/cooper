import { useEffect, useState } from 'react'
import Painel from './screens/Painel.jsx'
import Grupo from './screens/Grupo.jsx'
import RelatoNovo from './screens/RelatoNovo.jsx'
import Metricas from './screens/Metricas.jsx'
import { useUsandoMock } from './api.js'

// O painel (P3) é uma página à parte, aberta em outra aba a partir do app principal:
// /painel, /painel/grupo/:id, /painel/relato-novo, /painel/metricas
const BASE = '/painel'

const NAV = [
  [BASE, 'Painel', 'quadrilhas e grafo de relatos'],
  [`${BASE}/relato-novo`, 'Relato novo', 'analisar uma contestação'],
  [`${BASE}/metricas`, 'Resultados', 'o que o teste mostrou'],
]

function parseLocation() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  const resto = path.toLowerCase().startsWith(BASE) ? path.slice(BASE.length) || '/' : path
  const decoded = decodeURIComponent(resto).toLowerCase()

  if (decoded.startsWith('/grupo/') || decoded.startsWith('/grupos/')) {
    const parts = resto.split('/')
    const id = parts[2] ? decodeURIComponent(parts[2]) : null
    return { tela: 'grupo', grupoId: id, path: `${BASE}/grupo/${id || ''}` }
  }
  if (decoded === '/relato-novo' || decoded === '/relato') {
    return { tela: 'relato', grupoId: null, path: `${BASE}/relato-novo` }
  }
  if (decoded === '/metricas' || decoded === '/metrica') {
    return { tela: 'metricas', grupoId: null, path: `${BASE}/metricas` }
  }
  return { tela: 'painel', grupoId: null, path: BASE }
}

export default function App() {
  const [rota, setRota] = useState(parseLocation)
  const mock = useUsandoMock()

  useEffect(() => {
    const onPopState = () => {
      setRota(parseLocation())
    }
    window.addEventListener('popstate', onPopState)

    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navegar = (destinoPath) => {
    if (window.location.pathname !== destinoPath) {
      window.history.pushState({}, '', destinoPath)
    }
    setRota(parseLocation())
    window.scrollTo(0, 0)
  }

  const irParaGrupo = (grupoId) => {
    navegar(`${BASE}/grupo/${encodeURIComponent(grupoId)}`)
  }

  const ativo =
    rota.tela === 'grupo'
      ? BASE
      : rota.tela === 'relato'
        ? `${BASE}/relato-novo`
        : rota.tela === 'metricas'
          ? `${BASE}/metricas`
          : BASE

  return (
    <div className="app">
      <aside className="side">
        <a className="brand" href="/" title="Voltar à página inicial">
          <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <path d="M24 9.5A10 10 0 1 0 24 22.5" stroke="#0c1424" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="24.5" cy="9" r="3" fill="#2a45e0" />
            <circle cx="24.5" cy="23" r="3" fill="#2a45e0" />
          </svg>
          <span>cooper</span>
        </a>
        <nav className="nav">
          {NAV.map(([path, nome, dica]) => (
            <button
              key={path}
              type="button"
              className={ativo === path ? 'on' : ''}
              aria-current={ativo === path ? 'page' : undefined}
              onClick={() => navegar(path)}
            >
              {nome}
              <span className="nav-dica">{dica}</span>
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <div className={`status-api ${mock ? 'mock' : ''}`}>
            <i aria-hidden="true" />
            {mock ? 'Modo demonstração: servidor fora do ar' : 'Conectado ao servidor'}
          </div>
          <p style={{ marginBottom: 12 }}>Relatos simulados para teste.</p>
          <a href="/">← Página inicial</a>
        </div>
      </aside>
      <main className="main">
        {rota.tela === 'painel' && (
          <Painel
            abrirGrupo={irParaGrupo}
            irPara={(r) => navegar(r === 'relato' ? `${BASE}/relato-novo` : `${BASE}/metricas`)}
          />
        )}
        {rota.tela === 'grupo' && (
          <Grupo id={rota.grupoId} voltar={() => navegar(BASE)} />
        )}
        {rota.tela === 'relato' && <RelatoNovo abrirGrupo={irParaGrupo} />}
        {rota.tela === 'metricas' && <Metricas />}
      </main>
    </div>
  )
}
