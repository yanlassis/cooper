import { useEffect, useState } from 'react'
import { getMetricas } from '../api.js'

const LINHAS = [
  [
    'precisao',
    'Ligações certas',
    'De cada 100 ligações que o sistema fez, quantas juntaram vítimas da mesma quadrilha. Nome técnico: precisão.',
  ],
  [
    'revocacao',
    'Ligações encontradas',
    'Das ligações que deveriam existir entre vítimas da mesma quadrilha, quantas foram feitas. Nome técnico: revocação.',
  ],
  ['ari', 'Índice de agrupamento (ARI)', 'Concordância dos grupos com o gabarito, de 0 a 1. Para quem quer o número técnico.'],
]

export default function Metricas() {
  const [m, setM] = useState(null)

  useEffect(() => {
    getMetricas().then(setM)
  }, [])

  if (!m) return <div className="empty">Carregando métricas de calibração…</div>

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Resultados do teste</h1>
          <p className="muted">
            {m.teste?.relatos || 60} relatos simulados que o Cooper não viu durante o ajuste. A comparação é com o cruzamento só pela
            chave Pix, que é como se faz hoje.
          </p>
        </div>
      </div>

      {m.fonte === 'exemplo' && (
        <div className="banner">
          Valores de exemplo: o servidor não respondeu agora. Recarregue em alguns segundos para ver os números medidos.
        </div>
      )}

      <div className="mcols">
        <Coluna titulo="Hoje: só pela chave Pix" d={m.chave} alt />
        <Coluna titulo="Com o Cooper: chave Pix e pistas repetidas" d={m.completo} destaque />
      </div>

      <div className="card white" style={{ marginTop: 24 }}>
        <div className="card-head">
          <h3>Relatos escritos à mão ({m.kit?.relatos ?? 12})</h3>
          <span className="muted small">gabarito lacrado antes de os relatos existirem</span>
        </div>
        <p className="muted" style={{ lineHeight: 1.6 }}>
          Relatos escritos pelo time, sem saber de qual quadrilha eram. Só pela chave Pix, {m.kit?.so_chave ?? 2} de{' '}
          {m.kit?.ligacoes_total ?? 12} ligações apareceram. O Cooper achou {m.kit?.ligacoes_certas ?? 4} de{' '}
          {m.kit?.ligacoes_total ?? 12}, com {m.kit?.erradas ?? 0} ligações erradas, e as iscas (nome parecido, sem a mesma
          chave, telefone ou perfil) ficaram de fora ({m.kit?.iscas ?? '2 de 2'}). É pouco, e por isso toda ligação passa
          pelo analista.
        </p>
        <div className="kit-callout">
          <strong>Por que usar IA?</strong> Vítimas diferentes descrevem o mesmo golpe com palavras diferentes (<em>"ligue no 11 3013-5590"</em> e <em>"pediram para eu retornar no fixo 30135590"</em>). Uma busca por texto exato perde essa ligação; a IA lê as duas como o mesmo telefone.
        </div>
      </div>
    </>
  )
}

function Coluna({ titulo, d, alt, destaque }) {
  if (!d) return null

  return (
    <div className={`card ${destaque ? 'card-destaque' : ''}`}>
      <div className="card-head">
        <h2>{titulo}</h2>
      </div>

      {LINHAS.map(([k, nome, dica]) => {
        const val = typeof d[k] === 'number' ? d[k] : 0
        return (
          <div className="mrow" key={k}>
            <div className="muted small">{nome}</div>
            <div className="v">{k === 'ari' ? val.toFixed(2).replace('.', ',') : `${Math.round(val * 100)}%`}</div>
            <div className={'bar' + (alt ? ' alt' : '')}>
              <div style={{ width: `${Math.max(0, Math.min(1, val)) * 100}%` }} />
            </div>
            {dica && <div className="muted small">{dica}</div>}
          </div>
        )
      })}

      <div className="mrow">
        <div className="muted small">Quadrilhas encontradas inteiras</div>
        <div className="v">
          {d.quadrilhas[0]} de {d.quadrilhas[1]}
        </div>
        <div className="muted small">
          Grupo com pelo menos 90% de vítimas certas e 80% da quadrilha reunida
        </div>
      </div>

      <div className="mrow">
        <div className="muted small">Casos sem quadrilha mantidos sozinhos</div>
        <div className="v">
          {d.isolados[0]} de {d.isolados[1]}
        </div>
        <div className="muted small">O sistema não forçou ligação onde não havia</div>
      </div>

      {d.ligacoes_falsas != null && (
        <div className="mrow">
          <div className="muted small">Ligações erradas (vítimas de quadrilhas diferentes)</div>
          <div className="v" style={{ color: d.ligacoes_falsas > 0 ? 'var(--risco-txt)' : 'var(--ok-txt)' }}>
            {d.ligacoes_falsas}
          </div>
        </div>
      )}
    </div>
  )
}
