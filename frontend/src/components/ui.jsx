// Peças pequenas reaproveitadas nas telas do Cooper.

export function Chip({ kind = 'neutro', title, children }) {
  return <span className={`chip ${kind}`} title={title}>{children}</span>
}

// Confiança de ligação → chip de status (vermelho/âmbar/verde só em status)
export function ChipConfianca({ nivel, confirmado }) {
  if (confirmado) return <Chip kind="ok">Confirmado</Chip>
  if (nivel === 'alta') return <Chip kind="risco">Quadrilha provável</Chip>
  if (nivel === 'media') return <Chip kind="analise">Em análise</Chip>
  return <Chip kind="neutro">Sugestão</Chip>
}

export function ChipLaranja({ children = 'Laranja provável' }) {
  return <Chip kind="risco" title="Chave Pix que recebeu de 3 ou mais vítimas em até 7 dias">{children}</Chip>
}

export function Legenda({ completo }) {
  return (
    <div className="legend">
      <span><i className="dot tinta" />relato</span>
      <span><i className="dot cobalto" />chave Pix</span>
      <span><i className="dot laranja" />conta laranja provável</span>
      {completo && <span><i className="diamond" />pista em comum (telefone, perfil, link)</span>}
      {completo && <span><i className="dash" />ligação por pista</span>}
      <span><i className="dot risco" />caso sem grupo</span>
    </div>
  )
}

// Marca os trechos de evidência dentro do texto do relato (sem sobreposição)
export function TextoComEvidencia({ texto, evidencias = [] }) {
  if (!texto) return null
  const achados = []
  evidencias.forEach((e) => {
    const trecho = typeof e === 'string' ? e : e?.trecho
    if (!trecho || typeof trecho !== 'string') return
    const i = texto.indexOf(trecho)
    if (i >= 0) achados.push([i, i + trecho.length])
  })
  achados.sort((a, b) => a[0] - b[0])
  const out = []
  let cur = 0
  achados.forEach(([a, b], k) => {
    if (a < cur) return
    if (a > cur) out.push(texto.slice(cur, a))
    out.push(<span className="ev" key={k}>{texto.slice(a, b)}</span>)
    cur = b
  })
  out.push(texto.slice(cur))
  return <p>{out}</p>
}

// Linha do tempo semanal do grupo
export function TimelineSemanal({ pontos = [] }) {
  if (!pontos || pontos.length === 0) return null

  const maxRel = Math.max(...pontos.map((p) => (p.relatos ? p.relatos.length : 0)), 1)

  return (
    <div className="card timeline-card">
      <div className="card-head">
        <div>
          <h3>Linha do tempo da quadrilha</h3>
          <p className="muted small">Vítimas e prejuízo por semana, e quando a quadrilha trocou de conta laranja</p>
        </div>
      </div>
      <div className="timeline-track">
        {pontos.map((p, idx) => {
          const hasNovas = p.chaves_novas && p.chaves_novas.length > 0
          const iniStr = p.inicio ? p.inicio.slice(5).split('-').reverse().join('/') : ''
          const fimStr = p.fim ? p.fim.slice(5).split('-').reverse().join('/') : ''
          const nRelatos = p.relatos ? p.relatos.length : 0
          const barHeight = Math.max(12, Math.min(100, Math.round((nRelatos / maxRel) * 100)))

          return (
            <div key={idx} className={`timeline-step ${hasNovas ? 'step-alerta' : ''}`}>
              <div className="step-bar-wrap">
                <div className={`step-bar ${hasNovas ? 'alerta' : ''}`} style={{ height: `${barHeight}%` }} />
              </div>
              <div className="step-info">
                <span className="step-data">{iniStr} a {fimStr}</span>
                <span className="step-relatos"><strong>{nRelatos}</strong> {nRelatos === 1 ? 'relato' : 'relatos'}</span>
                <span className="step-valor muted small">R$ {Math.round(p.prejuizo || 0).toLocaleString('pt-BR')}</span>
                {hasNovas && (
                  <span className="step-badge-laranja" title={`Novas contas identificadas: ${p.chaves_novas.join(', ')}`}>
                    Trocou de laranja
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
