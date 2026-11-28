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
  [BASE, 'Painel'],
  [`${BASE}/relato-novo`, 'Relato novo'],
  [`${BASE}/metricas`, 'Métricas'],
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
        <div
          className="brand"
          style={{ cursor: 'pointer' }}
          onClick={() => navegar(BASE)}
        >
          <img src="/cooper-simbolo-branco.svg" width="30" height="30" alt="" />
          <span>cooper</span>
        </div>
        <nav className="nav">
          {NAV.map(([path, nome]) => (
            <button
              key={path}
              type="button"
              className={ativo === path ? 'on' : ''}
              onClick={() => navegar(path)}
            >
              {nome}
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: mock ? '#f6ad55' : '#48bb78',
                display: 'inline-block',
              }}
            />
            <span style={{ color: mock ? '#fbd38d' : '#9ae6b4', fontWeight: 500 }}>
              {mock ? 'Modo demonstração' : 'Conectado à API'}
            </span>
          </div>
          <span style={{ opacity: 0.65, fontSize: 12 }}>Dados sintéticos calibrados</span>
        </div>
      </aside>
      <main className="main">
        {rota.tela === 'painel' && <Painel abrirGrupo={irParaGrupo} />}
        {rota.tela === 'grupo' && (
          <Grupo id={rota.grupoId} voltar={() => navegar(BASE)} />
        )}
        {rota.tela === 'relato' && <RelatoNovo abrirGrupo={irParaGrupo} />}
        {rota.tela === 'metricas' && <Metricas />}
      </main>
    </div>
  )
}
