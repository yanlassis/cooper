import { useEffect, useRef, useState } from 'react'
import { Chip, ChipConfianca, ChipLaranja, TextoComEvidencia, TimelineSemanal } from '../components/ui.jsx'
import { getGrupo, postDossie, brl, dataBR } from '../api.js'

export default function Grupo({ id, voltar }) {
  const [d, setD] = useState(null)
  const [dossie, setDossie] = useState(null)
  const [gerando, setGerando] = useState(false)
  const [sel, setSel] = useState(null)
  const [todos, setTodos] = useState(false)
  const [confirmados, setConfirmados] = useState({})
  const refs = useRef({})

  useEffect(() => {
    setD(null)
    setDossie(null)
    setSel(null)
    setTodos(false)
    getGrupo(id).then(setD)
  }, [id])

  useEffect(() => {
    if (sel && refs.current[sel]) {
      refs.current[sel].scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [sel, todos])

  if (!d) return <div className="empty">Carregando detalhes da quadrilha…</div>
  const g = d.grupo
  const relatos = todos ? d.relatos : d.relatos.slice(0, 12)

  const gerar = async () => {
    setGerando(true)
    try {
      setDossie(await postDossie(g.id))
    } finally {
      setGerando(false)
    }
  }

  const abrirCitacao = (rid) => {
    if (!d.relatos.slice(0, 12).some((x) => x.id === rid)) {
      setTodos(true)
    }
    setSel(rid)
  }

  return (
    <div className="grupo-tela">
      <div className="page-head">
        <div>
          <button type="button" className="link back-btn" onClick={voltar}>
            ← Voltar ao Painel
          </button>
          <h1 style={{ marginTop: 8 }}>{g.rotulo}</h1>
          <p className="muted">
            {g.n_relatos} relatos de vítimas · {brl(g.prejuizo)} somados ·{' '}
            {g.periodo && g.periodo[0] ? `${dataBR(g.periodo[0])} a ${dataBR(g.periodo[1])}` : 'período ativo'} ·{' '}
            {g.chaves} chaves Pix identificadas
          </p>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <ChipConfianca nivel={g.confianca} />
          <button type="button" className="btn" onClick={gerar} disabled={gerando}>
            {gerando && <span className="spin" />}
            {dossie ? 'Gerar novo dossiê' : 'Gerar dossiê da quadrilha'}
          </button>
        </div>
      </div>

      <nav className="sumario" aria-label="Seções da quadrilha">
        {d.linha_do_tempo?.length > 0 && <a href="#linha-do-tempo">Linha do tempo</a>}
        <a href="#pistas">Chaves e pistas</a>
        <a href="#ligacoes">Ligações ({d.ligacoes.length})</a>
        <a href="#dossie">Dossiê</a>
        <a href="#relatos">Relatos ({d.relatos.length})</a>
      </nav>

      {d.linha_do_tempo && d.linha_do_tempo.length > 0 && (
        <div id="linha-do-tempo">
          <TimelineSemanal pontos={d.linha_do_tempo} />
        </div>
      )}

      <div className="cols">
        <div className="stack">
          <div className="card" id="pistas">
            <div className="card-head">
              <h3>Chaves Pix ({d.entidades.chaves.length})</h3>
              <span className="muted small">contas que receberam o Pix</span>
            </div>
            <div className="ent">
              {d.entidades.chaves.map((k) => (
                <div
                  className={`ent-row ${k.status === 'laranja_provavel' ? 'row-alerta' : ''}`}
                  key={k.id || k.valor}
                >
                  <div>
                    <span className="mono k" title={k.valor}>{k.valor}</span>
                    {k.status === 'laranja_provavel' && (
                      <div className="laranja-aviso">
                        <ChipLaranja />
                        <span className="small muted">
                          {k.motivo || 'Recebeu de 3+ vítimas em poucos dias — revisar antes de bloquear'}
                        </span>
                      </div>
                    )}
                  </div>
                  <span className="muted small nowrap">
                    {k.tipo} · {k.n_relatos} {k.n_relatos === 1 ? 'relato' : 'relatos'}
                  </span>
                </div>
              ))}
            </div>

            <div className="card-head" style={{ marginTop: 24 }}>
              <h3>Pistas que a quadrilha repete</h3>
              <span className="muted small">o que liga os relatos além da chave</span>
            </div>
            <div className="ent">
              {d.entidades.tracos.map((t, idx) => (
                <div className="ent-row" key={(t.tipo || '') + (t.valor || '') + idx}>
                  <div>
                    <span className="muted small">{t.tipo}</span>
                    <br />
                    <span className="mono">{t.valor}</span>
                  </div>
                  <span className={`small ${t.peso >= 1 ? 'tag-infra' : 'muted'}`}>
                    {t.peso >= 1 ? 'liga sozinha' : 'só reforça'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="card" id="ligacoes">
            <div className="card-head">
              <h3>Ligações entre relatos</h3>
              <span className="muted small">por que cada relato entrou aqui</span>
            </div>
            {d.ligacoes.map((l, i) => {
              const k = `${l.de}-${l.para}`
              const isConfirmado = !!confirmados[k]
              return (
                <div className="lig" key={k + i}>
                  <div className="lig-top">
                    <ChipConfianca nivel={l.confianca} confirmado={isConfirmado} />
                    {!l.sugestao && !isConfirmado && (
                      <button
                        type="button"
                        className="link small"
                        onClick={() => setConfirmados({ ...confirmados, [k]: true })}
                      >
                        Confirmar ligação
                      </button>
                    )}
                  </div>
                  <div className="lig-motivo">{l.motivo}</div>
                  {l.evidencia && (
                    <div className="small">
                      <span className="ev">{l.evidencia}</span>
                    </div>
                  )}
                  <div className="muted small mono">
                    {l.de} → {l.para}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="stack">
          {!dossie && !gerando && (
            <div className="card salvia dossie" id="dossie">
              <div className="card-head">
                <h2>Dossiê</h2>
              </div>
              <p className="muted" style={{ marginBottom: 16 }}>
                Um resumo da quadrilha para a contestação no MED 2.0 e para a polícia: prejuízo, contas laranja e
                próximos passos. Cada frase cita os relatos de onde saiu; clique na citação para abrir o relato.
              </p>
              <button type="button" className="btn" onClick={gerar}>
                Gerar dossiê da quadrilha
              </button>
            </div>
          )}

          {(dossie || gerando) && (
            <div className="card salvia dossie" id="dossie">
              <div className="card-head">
                <h2>Dossiê para o MED 2.0 e a polícia</h2>
                {gerando && <span className="muted small">gerando o dossiê, leva alguns segundos…</span>}
              </div>
              {dossie &&
                dossie.secoes.map((s) => (
                  <div key={s.titulo} className="dossie-secao">
                    <h3>{s.titulo}</h3>
                    {s.frases.map((f, i) => (
                      <p key={i}>
                        {f.texto}{' '}
                        {f.citacoes &&
                          f.citacoes.map((c, j) => (
                            <span key={c}>
                              <button
                                type="button"
                                className="cite"
                                onClick={() => abrirCitacao(c)}
                                title={`Abrir relato ${c}`}
                              >
                                {j === 0 ? '[' : ''}
                                {c}
                                {j === f.citacoes.length - 1 ? ']' : ','}
                              </button>{' '}
                            </span>
                          ))}
                      </p>
                    ))}
                  </div>
                ))}
            </div>
          )}

          <div className="card-head" style={{ marginBottom: 0 }} id="relatos">
            <h2>Relatos das vítimas ({d.relatos.length})</h2>
            <span className="muted small">os trechos marcados são as pistas encontradas</span>
          </div>

          {relatos.map((x) => (
            <div
              key={x.id}
              ref={(el) => (refs.current[x.id] = el)}
              className={'relato' + (sel === x.id ? ' sel' : '')}
            >
              <div className="relato-top">
                <span className="mono bold">{x.id}</span>
                <span className="muted small">
                  {dataBR(x.data)} · {x.municipio || 'Local não informado'} · {brl(x.valor)}
                </span>
                {x.idade_vitima && (
                  <span className="small muted">({x.idade_vitima} anos)</span>
                )}
              </div>
              <TextoComEvidencia texto={x.texto} evidencias={x.evidencias} />
            </div>
          ))}

          {!todos && d.relatos.length > 12 && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => setTodos(true)}
              style={{ marginTop: 8 }}
            >
              Mostrar todos os {d.relatos.length} relatos
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
