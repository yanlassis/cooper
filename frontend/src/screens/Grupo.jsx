import { useEffect, useState } from 'react'
import { ChipConfianca, TextoComEvidencia } from '../components/ui.jsx'
import { getGrupo, postDossie, brl, dataBR } from '../api.js'

// Ficha da quadrilha numa tela só, sem rolagem: cabeçalho com os números, a linha do tempo em
// barras, e três colunas curtas (contas que receberam, o que a quadrilha repete, relatos).
// O texto de cada relato e o dossiê abrem num painel lateral, por cima, quando o analista pede.

export default function Grupo({ id, voltar }) {
  const [d, setD] = useState(null)
  const [dossie, setDossie] = useState(null)
  const [gerando, setGerando] = useState(false)
  const [painel, setPainel] = useState(null) // { tipo: 'relato', id } | { tipo: 'dossie' }

  useEffect(() => {
    setD(null)
    setDossie(null)
    setPainel(null)
    getGrupo(id).then(setD)
  }, [id])

  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && setPainel(null)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [])

  if (!d) return <div className="empty">Carregando a quadrilha…</div>
  const g = d.grupo
  const pontos = d.linha_do_tempo || []
  const maxRel = Math.max(1, ...pontos.map((p) => (p.relatos ? p.relatos.length : 0)))
  const trocas = pontos.reduce((n, p) => n + (p.chaves_novas?.length || 0), 0)
  const laranjas = d.entidades.chaves.filter((k) => k.status === 'laranja_provavel').length
  const maxChave = Math.max(1, ...d.entidades.chaves.map((k) => k.n_relatos || 0))
  const porChave = d.ligacoes.filter((l) => l.confianca === 'alta').length
  const porTraco = d.ligacoes.length - porChave
  const relatoAberto = painel?.tipo === 'relato' ? d.relatos.find((x) => x.id === painel.id) : null

  const gerar = async () => {
    setPainel({ tipo: 'dossie' })
    if (dossie) return
    setGerando(true)
    try {
      setDossie(await postDossie(g.id))
    } finally {
      setGerando(false)
    }
  }

  return (
    <div className="gq">
      <header className="gq-topo">
        <div className="gq-titulo">
          <button type="button" className="link back-btn" onClick={voltar}>
            ← Voltar ao painel
          </button>
          <h1>{g.rotulo}</h1>
          <p>
            <b>{g.n_relatos}</b> vítimas, <b>{brl(g.prejuizo)}</b> de prejuízo somado
            {g.periodo?.[0] ? <>, de {dataBR(g.periodo[0])} a {dataBR(g.periodo[1])}</> : null}.
            {trocas > 1 && <> A quadrilha usou <b>{trocas} contas laranja</b> e manteve a mesma conversa.</>}
          </p>
        </div>
        <div className="gq-acoes">
          <ChipConfianca nivel={g.confianca} />
          <button type="button" className="btn" onClick={gerar} disabled={gerando}>
            {gerando && <span className="spin" />}
            {dossie ? 'Abrir dossiê' : 'Gerar dossiê'}
          </button>
        </div>
      </header>

      {pontos.length > 0 && (
        <section className="gq-tempo" aria-label="Vítimas por semana">
          <div className="gq-barras">
          {pontos.map((p, i) => {
            const n = p.relatos ? p.relatos.length : 0
            const troca = p.chaves_novas?.length > 0
            return (
              <div
                key={i}
                className={'gq-semana' + (troca ? ' troca' : '')}
                title={`${dataBR(p.inicio)} a ${dataBR(p.fim)}: ${n} ${n === 1 ? 'relato' : 'relatos'}, ${brl(p.prejuizo)}${troca ? ' · trocou de conta laranja' : ''}`}
              >
                <span className="gq-barra" style={{ height: `${Math.max(6, (n / maxRel) * 100)}%` }} />
                <span className="gq-sem-n">{n}</span>
                <span className="gq-sem-d">{p.inicio ? p.inicio.slice(5).split('-').reverse().join('/') : ''}</span>
              </div>
            )
          })}
          </div>
          <p className="gq-tempo-leg">
            <span><i className="gq-dot" /> vítimas por semana</span>
            <span><i className="gq-dot troca" /> semana em que entrou uma conta laranja nova</span>
          </p>
        </section>
      )}

      <section className="gq-cols">
        <div className="gq-bloco">
          <h2>Contas que receberam o Pix</h2>
          <ul className="gq-lista">
            {d.entidades.chaves.map((k) => (
              <li key={k.id || k.valor} className={k.status === 'laranja_provavel' ? 'alerta' : ''} title={k.motivo || k.valor}>
                <span className="gq-val mono">{k.valor}</span>
                <span className="gq-medida">
                  <i style={{ width: `${((k.n_relatos || 0) / maxChave) * 100}%` }} />
                </span>
                <span className="gq-n">{k.n_relatos}</span>
              </li>
            ))}
          </ul>
          {laranjas > 0 && (
            <p className="gq-nota risco">
              {laranjas} {laranjas === 1 ? 'conta recebeu' : 'contas receberam'} de várias vítimas em poucos dias. É pista, não culpa: revise antes de pedir bloqueio.
            </p>
          )}
        </div>

        <div className="gq-bloco">
          <h2>O que a quadrilha repete</h2>
          <ul className="gq-lista">
            {d.entidades.tracos.map((t, i) => (
              <li key={(t.tipo || '') + (t.valor || '') + i}>
                <span className="gq-tipo">{t.tipo}</span>
                <span className="gq-val mono">{t.valor}</span>
                <span className={'gq-peso' + (t.peso >= 1 ? ' liga' : '')}>{t.peso >= 1 ? 'liga sozinha' : 'só reforça'}</span>
              </li>
            ))}
          </ul>
          <p className="gq-nota">
            {d.ligacoes.length} ligações: {porChave} pela mesma chave Pix e {porTraco} pela infraestrutura que se repete.
          </p>
        </div>

        <div className="gq-bloco">
          <h2>Relatos das vítimas</h2>
          <ul className="gq-relatos">
            {d.relatos.map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  className={relatoAberto?.id === x.id ? 'on' : ''}
                  onClick={() => setPainel({ tipo: 'relato', id: x.id })}
                >
                  <span className="mono">{x.id}</span>
                  <span className="gq-cidade">{x.municipio || '—'}</span>
                  <span className="gq-valor">{brl(x.valor)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {painel && (
        <>
          <div className="gq-veu" onClick={() => setPainel(null)} />
          <aside className="gq-painel" role="dialog" aria-label={painel.tipo === 'dossie' ? 'Dossiê' : `Relato ${painel.id}`}>
            <button type="button" className="gq-fechar" onClick={() => setPainel(null)} aria-label="Fechar">
              ×
            </button>

            {relatoAberto && (
              <>
                <h2 className="mono">{relatoAberto.id}</h2>
                <p className="gq-meta">
                  {dataBR(relatoAberto.data)} · {relatoAberto.municipio || 'local não informado'} · {brl(relatoAberto.valor)}
                  {relatoAberto.idade_vitima ? ` · ${relatoAberto.idade_vitima} anos` : ''}
                </p>
                <div className="gq-texto">
                  <TextoComEvidencia texto={relatoAberto.texto} evidencias={relatoAberto.evidencias} />
                </div>
                <p className="gq-nota">Os trechos marcados são as pistas que o LLM tirou do relato.</p>
              </>
            )}

            {painel.tipo === 'dossie' && (
              <>
                <h2>Dossiê para o MED 2.0 e a polícia</h2>
                {gerando && <p className="gq-meta">Gerando o dossiê, leva alguns segundos…</p>}
                {dossie?.secoes?.map((s) => (
                  <div key={s.titulo} className="dossie-secao">
                    <h3>{s.titulo}</h3>
                    {s.frases.map((f, i) => (
                      <p key={i}>
                        {f.texto}{' '}
                        {f.citacoes?.map((c) => (
                          <button key={c} type="button" className="cite" onClick={() => setPainel({ tipo: 'relato', id: c })}>
                            [{c}]
                          </button>
                        ))}
                      </p>
                    ))}
                  </div>
                ))}
              </>
            )}
          </aside>
        </>
      )}
    </div>
  )
}
