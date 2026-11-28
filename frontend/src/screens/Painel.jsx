import { useEffect, useRef, useState } from 'react'
import Graph from '../components/Graph.jsx'
import { Legenda } from '../components/ui.jsx'
import { getGrupos, getMetricas } from '../api.js'

// Painel numa tela só. A manchete é o dado: uma frase com os números do pitch substitui os
// cartões de números, os atalhos e o banner de alerta. Trocar "Hoje" x "Com o Cooper" reescreve a
// frase e os números rolam até o valor novo. O grafo ocupa o resto; um grupo abre com um clique nele.
// Fontes: quadrilhas inteiras e ligações falsas em GET /metricas; o resto em GET /grupos.

export default function Painel({ abrirGrupo }) {
  const [modo, setModo] = useState('completo')
  const [dados, setDados] = useState(null)
  const [met, setMet] = useState(null)
  const [erro, setErro] = useState(false)
  const seq = useRef(0)

  useEffect(() => {
    getMetricas().then(setMet).catch(() => setMet(null))
  }, [])

  useEffect(() => {
    const mine = ++seq.current
    setErro(false)
    getGrupos(modo)
      .then((d) => mine === seq.current && setDados(d))
      .catch(() => mine === seq.current && setErro(true))
  }, [modo])

  const n = dados?.numeros
  const completo = modo === 'completo'
  const m = met?.[modo]
  const [inteiras, total] = m?.quadrilhas || [0, 4]
  const falsas = m?.ligacoes_falsas ?? 0
  const laranjas = n?.laranjas_provaveis || 0

  return (
    <div className="pq">
      <header className="pq-topo">
        <h1 className="pq-manchete" aria-live="polite">
          {!n ? (
            'Carregando os relatos…'
          ) : completo ? (
            <>
              <Num v={n.relatos} /> relatos viraram <Num v={inteiras} /> quadrilhas inteiras e{' '}
              <Num v={n.prejuizo_agrupado} brl /> de prejuízo somado.
            </>
          ) : (
            <>
              Pela chave Pix, os mesmos <Num v={n.relatos} /> relatos ficam em <Num v={n.grupos} /> grupos soltos
              {inteiras === 0 ? ' e nenhuma quadrilha aparece inteira.' : <>, com <Num v={inteiras} /> de {total} quadrilhas inteiras.</>}
            </>
          )}
        </h1>

        <div className="pq-modo" role="group" aria-label="Como ligar os relatos">
          <button type="button" className={!completo ? 'on' : ''} aria-pressed={!completo} onClick={() => setModo('chave')}>
            Hoje, só a chave Pix
          </button>
          <button type="button" className={completo ? 'on' : ''} aria-pressed={completo} onClick={() => setModo('completo')}>
            Com o Cooper
          </button>
        </div>

        {n && (
          <p className="pq-nota">
            {completo ? (
              <>
                {falsas === 0
                  ? 'Nenhuma vítima foi ligada à quadrilha errada.'
                  : `${falsas} ligações precisam de revisão.`}{' '}
                O que liga é a infraestrutura que a quadrilha repete: telefone de retorno, link e perfil.
              </>
            ) : (
              'É assim que o banco cruza hoje: a quadrilha troca de conta laranja toda semana e some em casos pequenos.'
            )}
            {laranjas > 0 && (
              <span className="pq-laranja" title="Chaves que receberam de várias vítimas em poucos dias. É pista, não culpa.">
                <i aria-hidden="true" />
                {laranjas} {laranjas === 1 ? 'chave parece' : 'chaves parecem'} conta laranja: revise antes de pedir bloqueio.
              </span>
            )}
          </p>
        )}
      </header>

      <section className="pq-quadro graph-wrap" aria-label="Grafo de relatos ligados">
        {erro ? (
          <div className="empty">O grafo não carregou. Confira se a API está no ar e recarregue a página.</div>
        ) : (
          <Graph nos={dados?.nos} arestas={dados?.arestas} grupos={dados?.grupos} onGrupo={abrirGrupo} />
        )}
        <Legenda completo={completo} />
      </section>
    </div>
  )
}

// Número que rola do valor anterior até o novo quando o modo muda (resposta ao clique).
function Num({ v, brl = false }) {
  const [mostrado, setMostrado] = useState(v ?? 0)
  const anterior = useRef(v ?? 0)
  useEffect(() => {
    const de = anterior.current
    const ate = Number(v) || 0
    anterior.current = ate
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || de === ate) {
      setMostrado(ate)
      return
    }
    let raf
    const t0 = performance.now()
    const passo = (agora) => {
      const p = Math.min(1, (agora - t0) / 650)
      const e = 1 - Math.pow(1 - p, 3)
      setMostrado(de + (ate - de) * e)
      if (p < 1) raf = requestAnimationFrame(passo)
    }
    raf = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(raf)
  }, [v])
  const txt = brl
    ? 'R$ ' + Math.round(mostrado).toLocaleString('pt-BR')
    : Math.round(mostrado).toLocaleString('pt-BR')
  return <b className="pq-num">{txt}</b>
}
