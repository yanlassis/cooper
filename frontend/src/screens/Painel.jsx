import { useEffect, useRef, useState } from 'react'
import Graph from '../components/Graph.jsx'
import { Chip, Legenda } from '../components/ui.jsx'
import { getGrupos, brl, pct, dataBR } from '../api.js'

export default function Painel({ abrirGrupo, irPara }) {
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
          <h1>Quadrilhas de golpe no Pix</h1>
          <p className="muted">
            {completo
              ? 'Com o Cooper: relatos ligados pela mesma chave Pix e pelas pistas que a quadrilha repete, como o telefone de retorno, o WhatsApp, o link ou o perfil.'
              : 'Como é hoje no banco: um relato só se liga a outro quando a chave Pix é a mesma. Como a quadrilha troca de conta laranja, ela se espalha em vários casos soltos.'}
          </p>
        </div>
        <div className="seg" role="group" aria-label="Modo de ligação">
          <button
            type="button"
            className={!completo ? 'on' : ''}
            onClick={() => setModo('chave')}
          >
            Só chave Pix (hoje)
          </button>
          <button
            type="button"
            className={completo ? 'on' : ''}
            onClick={() => setModo('completo')}
          >
            Com o Cooper
          </button>
        </div>
      </div>

      <div className="atalhos" aria-label="O que dá para fazer aqui">
        <button
          type="button"
          className="atalho"
          onClick={() => document.getElementById('quadrilhas')?.scrollIntoView({ behavior: 'smooth' })}
        >
          <strong>Investigar uma quadrilha <span className="seta">↓</span></strong>
          <span>Relatos, chaves Pix, linha do tempo e as ligações com a prova de cada uma.</span>
        </button>
        <button
          type="button"
          className="atalho"
          disabled={!dados?.grupos?.length}
          onClick={() => dados?.grupos?.[0] && abrirGrupo(dados.grupos[0].abre || dados.grupos[0].id)}
        >
          <strong>Gerar um dossiê <span className="seta">→</span></strong>
          <span>Resumo para a contestação no MED 2.0 e para a polícia, citando os relatos.</span>
        </button>
        <button type="button" className="atalho" onClick={() => irPara?.('relato')}>
          <strong>Analisar um relato novo <span className="seta">→</span></strong>
          <span>Cole a contestação e veja em segundos se ela pertence a uma quadrilha.</span>
        </button>
        <button type="button" className="atalho" onClick={() => setModo(completo ? 'chave' : 'completo')}>
          <strong>{completo ? 'Ver como é hoje' : 'Ver com o Cooper'} <span className="seta">⇄</span></strong>
          <span>
            {completo
              ? 'Ligue só pela chave Pix e veja as quadrilhas se desfazerem em casos soltos.'
              : 'Volte a ligar pelas pistas que a quadrilha repete e veja os grupos se formarem.'}
          </span>
        </button>
      </div>

      <div className="stats">
        <Stat
          num={n ? n.relatos : '—'}
          lab="relatos analisados"
          src="relatos simulados para teste"
        />
        <Stat
          num={n ? n.grupos : '—'}
          lab={completo ? 'quadrilhas encontradas' : 'grupos pequenos'}
          src={completo ? 'ligadas por chave Pix, telefone ou perfil' : 'só relatos com a mesma chave Pix'}
        />
        <Stat
          num={n ? brl(n.prejuizo_agrupado) : '—'}
          lab="prejuízo somado"
          src="valores dos relatos que entraram em algum grupo"
        />
        <Stat
          num={n ? pct(n.pct_ligados) : '—'}
          lab="relatos ligados"
          src={n ? `${n.isolados} ${n.isolados === 1 ? 'caso ficou' : 'casos ficaram'} sem grupo` : ''}
        />
      </div>

      {n?.laranjas_provaveis > 0 && (
        <div className="alerta-box" role="note">
          <div>
            <strong>
              {n.laranjas_provaveis} {n.laranjas_provaveis === 1 ? 'chave Pix parece' : 'chaves Pix parecem'} conta laranja.
            </strong>{' '}
            {n.laranjas_provaveis === 1 ? 'Recebeu' : 'Receberam'} de várias vítimas em poucos dias. Revise antes de pedir bloqueio.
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
        <div className="grupos-section" id="quadrilhas">
          <div className="card-head">
            <h2>{completo ? 'Quadrilhas encontradas' : 'Grupos formados só pela chave Pix'}</h2>
            <span className="muted small">
              {completo
                ? 'Abra uma quadrilha para ver os relatos, as provas e gerar o dossiê'
                : 'A quadrilha troca de conta laranja toda semana e se espalha em grupos pequenos'}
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
                  <span>Abrir quadrilha →</span>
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
