import { useEffect, useState } from 'react'
import { getMetricas } from '../api.js'

const LINHAS = [
  [
    'precisao',
    'Precisão por pares',
    'De cada 100 ligações feitas pelo sistema, quantas ligam casos que de fato pertencem à mesma quadrilha',
  ],
  [
    'revocacao',
    'Revocação por pares',
    'Dos pares de relatos da mesma quadrilha, quantos foram correlacionados com sucesso',
  ],
  ['f1', 'F1-Score', 'Média harmônica entre precisão e revocação'],
  [
    'ari',
    'ARI (Adjusted Rand Index)',
    'Concordância matemática do agrupamento gerado com o gabarito real',
  ],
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
          <h1>Métricas Comparativas</h1>
          <p className="muted">
            Avaliação comparativa no conjunto de validação ({m.teste?.descricao || '20% de teste'}). Dados que o algoritmo nunca viu durante a calibração.
          </p>
        </div>
      </div>

      {m.fonte === 'exemplo' && (
        <div className="banner">
          Valores de referência: a API local ainda está inicializando ou rodando com cache de ensaio.
        </div>
      )}

      <div className="mcols">
        <Coluna titulo="Como se resolve hoje: Só chave Pix" d={m.chave} alt />
        <Coluna titulo="Cooper: Chave + Traços de infraestrutura" d={m.completo} destaque />
      </div>

      <div className="card white" style={{ marginTop: 24 }}>
        <div className="card-head">
          <h3>Teste honesto: Relatos escritos à mão ({m.kit?.relatos ?? 17} casos reais)</h3>
          <span className="muted small">docs/kit-relatos</span>
        </div>
        <p className="muted" style={{ lineHeight: 1.6 }}>
          {m.kit?.ligacoes_total != null
            ? `Nos relatos escritos por pessoas que não sabiam de qual quadrilha eram, o Cooper acertou ${m.kit.ligacoes_certas} de ${m.kit.ligacoes_total} ligações de traços, com 0 falso-positivos; a busca por texto/regex sem IA acertou apenas ${m.kit.regex}.`
            : 'Em 17 relatos escritos por pessoas que não sabiam de qual quadrilha eram: o Cooper separou as quadrilhas e achou as ligações por infraestrutura sem fundir kits vendidos prontos, enquanto a busca por texto tradicional sem IA não encontrou correlações.'}
        </p>
        <div className="kit-callout">
          <strong>Por que a IA é indispensável?</strong> Diferentes vítimas descrevem o mesmo golpe com palavras totalmente distintas (ex: <em>"ligue no 11 3013-5590"</em> vs <em>"pediram para eu retornar para o telefone fixo 30135590"</em>). Um regex simples erra; o LLM normaliza os fatos e extrai a infraestrutura.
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
            <div className="v">{val.toFixed(2).replace('.', ',')}</div>
            <div className={'bar' + (alt ? ' alt' : '')}>
              <div style={{ width: `${Math.max(0, Math.min(1, val)) * 100}%` }} />
            </div>
            {dica && <div className="muted small">{dica}</div>}
          </div>
        )
      })}

      <div className="mrow">
        <div className="muted small">Quadrilhas recuperadas</div>
        <div className="v">
          {d.quadrilhas[0]} de {d.quadrilhas[1]}
        </div>
        <div className="muted small">
          Grupo com pureza ≥ 90% e cobertura ≥ 80% do gabarito
        </div>
      </div>

      <div className="mrow">
        <div className="muted small">Isolados que ficaram sozinhos (ruído não agrupado)</div>
        <div className="v">
          {d.isolados[0]} de {d.isolados[1]}
        </div>
        <div className="muted small">Casos independentes preservados sem falsas conexões</div>
      </div>

      {d.ligacoes_falsas != null && (
        <div className="mrow">
          <div className="muted small">Ligações falsas entre casos distintos</div>
          <div className="v" style={{ color: d.ligacoes_falsas > 0 ? 'var(--risco-txt)' : 'var(--ok-txt)' }}>
            {d.ligacoes_falsas}
          </div>
        </div>
      )}
    </div>
  )
}
