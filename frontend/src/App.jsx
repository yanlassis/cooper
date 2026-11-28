import { useEffect, useState } from 'react'
import Painel from './screens/Painel.jsx'
import Grupo from './screens/Grupo.jsx'
import RelatoNovo from './screens/RelatoNovo.jsx'
import Metricas from './screens/Metricas.jsx'
import { useUsandoMock } from './api.js'

const NAV = [
  ['/painel', 'Painel'],
  ['/relato-novo', 'Relato novo'],
  ['/metricas', 'Métricas'],
]

function parseLocation() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  const decoded = decodeURIComponent(path).toLowerCase()

  if (decoded === '/' || decoded === '/painel') {
    return { tela: 'painel', grupoId: null, path: '/painel' }
  }
  if (decoded.startsWith('/grupo/') || decoded.startsWith('/grupos/')) {
    const parts = path.split('/')
    const id = parts[2] ? decodeURIComponent(parts[2]) : null
    return { tela: 'grupo', grupoId: id, path: `/grupo/${id || ''}` }
  }
  if (decoded === '/relato-novo' || decoded === '/relato' || decoded === '/relato novo') {
    return { tela: 'relato', grupoId: null, path: '/relato-novo' }
  }
  if (decoded === '/metricas' || decoded === '/metrica') {
    return { tela: 'metricas', grupoId: null, path: '/metricas' }
  }
  return { tela: 'painel', grupoId: null, path: '/painel' }
}

export default function App() {
  const [rota, setRota] = useState(parseLocation)
  const mock = useUsandoMock()

  useEffect(() => {
    const onPopState = () => {
      setRota(parseLocation())
    }
    window.addEventListener('popstate', onPopState)

    // Se estiver na raiz "/", atualiza a barra para "/painel" sem criar entrada no histórico
    if (window.location.pathname === '/' || window.location.pathname === '') {
      window.history.replaceState({}, '', '/painel')
    }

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
    navegar(`/grupo/${encodeURIComponent(grupoId)}`)
  }

  const ativo =
    rota.tela === 'grupo'
      ? '/painel'
      : rota.tela === 'relato'
        ? '/relato-novo'
        : rota.tela === 'metricas'
          ? '/metricas'
          : '/painel'

  return (
    <div className="app">
      <aside className="side">
        <div
          className="brand"
          style={{ cursor: 'pointer' }}
          onClick={() => navegar('/painel')}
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
          <Grupo id={rota.grupoId} voltar={() => navegar('/painel')} />
        )}
        {rota.tela === 'relato' && <RelatoNovo abrirGrupo={irParaGrupo} />}
        {rota.tela === 'metricas' && <Metricas />}
      </main>
    </div>
  )
}
