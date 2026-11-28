import { useEffect, useRef, useState } from 'react'
import Graph from '../components/Graph.jsx'
import { Chip, Legenda } from '../components/ui.jsx'
import { getGrupos, brl, pct, dataBR } from '../api.js'

export default function Painel({ abrirGrupo }) {
  const [modo, setModo] = useState('completo')
  const [dados, setDados] = useState(null)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState(false)
  const seq = useRef(0)

  useEffect(() => {
    const mine = ++seq.current
    setErro(false)
    setCarregando(true)
    getGrupos(modo)
      .then((d) => {
        if (mine === seq.current) {
          setDados(d)
          setCarregando(false)
        }
      })
      .catch(() => {
        if (mine === seq.current) {
          setErro(true)
          setCarregando(false)
        }
      })
  }, [modo])

  const n = dados?.numeros
  const completo = modo === 'completo'

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Painel de Fraudes</h1>
          <p className="muted">
            {completo
              ? 'Cooper: relatos ligados pela chave Pix e pela infraestrutura repetida (telefone de contato, WhatsApp, link do token, perfil).'
              : 'Como se vê hoje no banco: cada relato só se liga a outro quando a chave Pix é a mesma. As quadrilhas trocam de laranja e somem em dezenas de casos soltos.'}
          </p>
        </div>
        <div className="seg" role="group" aria-label="Modo de ligação">
          <button
            type="button"
            className={!completo ? 'on' : ''}
            onClick={() => setModo('chave')}
          >
            Só chave
          </button>
          <button
            type="button"
            className={completo ? 'on' : ''}
            onClick={() => setModo('completo')}
          >
            Chave + traços
          </button>
        </div>
      </div>

      <div className="stats">
        <Stat
          num={n ? n.relatos : '—'}
          lab="relatos analisados"
          src={n?.fonte || 'dados sintéticos calibrados'}
        />
        <Stat
          num={n ? n.grupos : '—'}
          lab={completo ? 'quadrilhas identificadas' : 'grupos e casos soltos'}
          src={
            completo
              ? '4 de 4 quadrilhas recuperadas'
              : '0 de 4 quadrilhas recuperadas'
          }
        />
        <Stat
          num={n ? brl(n.prejuizo_agrupado) : '—'}
          lab="prejuízo agrupado"
          src="soma dos valores dos relatos ligados"
        />
        <Stat
          num={n ? pct(n.pct_ligados) : '—'}
          lab="relatos ligados"
          src={n ? `${n.isolados} casos sem ligação (ruído)` : ''}
        />
      </div>

      {n?.laranjas_provaveis > 0 && (
        <div className="alerta-box">
          <span className="alerta-icon">⚠️</span>
          <div>
            <strong>Alerta de inteligência:</strong> {n.laranjas_provaveis} chave Pix com padrão de possível conta laranja (recebeu de múltiplas vítimas em poucos dias) — revisar antes de qualquer pedido de bloqueio.
          </div>
        </div>
      )}

      <div className="graph-wrap">
        {erro ? (
          <div className="empty">Não consegui carregar o grafo de relacionamentos.</div>
        ) : (
          <Graph
            nos={dados?.nos}
            arestas={dados?.arestas}
            grupos={dados?.grupos}
            onGrupo={abrirGrupo}
          />
        )}
        <Legenda completo={completo} />
      </div>

      {dados && (
        <div className="grupos-section">
          <div className="card-head">
            <h2>{completo ? 'Quadrilhas identificadas' : 'Grupos formados só por chave Pix'}</h2>
            <span className="muted small">
              {completo
                ? 'Clique num grupo para inspecionar as evidências e emitir o dossiê'
                : 'Muitos núcleos pequenos devido à rotação semanal de contas laranja'}
            </span>
          </div>

          <div className="glist">
            {dados.grupos.slice(0, completo ? 8 : 6).map((g) => (
              <button
                key={g.id}
                className="gitem"
                onClick={() => abrirGrupo(g.abre || g.id)}
              >
                <div className="gitem-header">
                  <span className="t">{g.rotulo}</span>
                  <Chip
                    kind={
                      g.confianca === 'alta'
                        ? 'risco'
                        : g.confianca === 'media'
                          ? 'analise'
                          : 'neutro'
                    }
                  >
                    {g.confianca === 'alta'
                      ? 'Quadrilha provável'
                      : g.confianca === 'media'
                        ? 'Em análise'
                        : 'Sugestão'}
                  </Chip>
                </div>
                <div className="muted small gitem-sub">
                  <span>{g.n_relatos} relatos</span>
                  <span>·</span>
                  <span>{brl(g.prejuizo)}</span>
                  {g.periodo && g.periodo[0] && (
                    <>
                      <span>·</span>
                      <span>{dataBR(g.periodo[0])} a {dataBR(g.periodo[1])}</span>
                    </>
                  )}
                </div>
                <div className="gitem-action">
                  <span>Investigar quadrilha →</span>
                </div>
              </button>
            ))}
            {!completo && dados.grupos.length > 6 && (
              <div className="gitem-more muted small">
                e mais {dados.grupos.length - 6} pequenos grupos isolados
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}

function Stat({ num, lab, src }) {
  return (
    <div className="stat">
      <div className="num">{num}</div>
      <div className="lab">{lab}</div>
      <div className="src">{src}</div>
    </div>
  )
}
