import { useEffect, useMemo, useState } from 'react'
import Graph from '../components/Graph.jsx'
import { Legenda, ChipConfianca } from '../components/ui.jsx'
import { getGrupos, postRelato, EXEMPLOS } from '../api.js'

export default function RelatoNovo({ abrirGrupo }) {
  const [texto, setTexto] = useState('')
  const [res, setRes] = useState(null)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState(null)
  const [base, setBase] = useState(null)

  useEffect(() => {
    getGrupos('completo').then(setBase)
  }, [])

  const enviar = async () => {
    if (!texto.trim()) return
    setCarregando(true)
    setErro(null)
    try {
      const resp = await postRelato(texto)
      setRes(resp)
    } catch (e) {
      setRes(null)
      setErro(e.name === 'AbortError' ? 'A análise demorou demais. Tente de novo.' : `Não foi possível analisar o relato (${e.message}).`)
    } finally {
      setCarregando(false)
    }
  }

  // O relato novo aparece no grafo: perto do traço do grupo, ou vermelho se for caso novo
  const grafo = useMemo(() => {
    if (!base) return null
    if (!res) return { nos: base.nos, arestas: base.arestas }

    const gid = res.grupo || res.grupo_id
    const hub = gid
      ? base.nos.find(
          (n) =>
            (n.grupo === gid || n.grupo_id === gid) &&
            (n.tipo === 'telefone' || n.tipo === 'traco'),
        ) || base.nos.find((n) => n.grupo === gid || n.grupo_id === gid)
      : null

    const pos =
      res.x != null
        ? { x: res.x, y: res.y }
        : hub
          ? { x: hub.x + 36, y: hub.y - 36 }
          : { x: 520, y: 565 }

    const novo = {
      id: 'NOVO',
      tipo: 'relato',
      grupo: gid,
      grupo_id: gid,
      x: pos.x,
      y: pos.y,
      novo: true,
      rotulo: 'seu relato',
      iso: !gid,
    }

    return {
      nos: [...base.nos, novo],
      arestas: hub
        ? [
            ...base.arestas,
            {
              de: 'NOVO',
              para: hub.id,
              tipo: 'traco',
              confianca: res.confianca || 'alta',
            },
          ]
        : base.arestas,
    }
  }, [base, res])

  const gid = res?.grupo || res?.grupo_id
  const nomeGrupo = gid && base?.grupos.find((g) => g.id === gid)?.rotulo

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Relato novo</h1>
          <p className="muted">
            Cole o texto da contestação ou escreva com as suas palavras. O Cooper separa as pistas (chave Pix, telefone, perfil, link) e diz se o relato pertence a uma quadrilha já conhecida, e por quê.
          </p>
        </div>
      </div>

      <div className="novo-grid">
        <div>
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Descreva o golpe sofrido pela vítima: quem ligou, o que falaram, telefones de retorno informados, links, chave Pix transferida..."
          />
          <div className="exemplos">
            {EXEMPLOS.map((e) => (
              <button
                key={e.rotulo}
                type="button"
                className="btn ghost sm"
                onClick={() => {
                  setTexto(e.texto)
                  setRes(null)
                }}
              >
                {e.rotulo}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn"
            onClick={enviar}
            disabled={carregando || !texto.trim()}
          >
            {carregando && <span className="spin" />}
            Analisar relato
          </button>
        </div>

        <div>
          {erro && <div className="card empty">{erro}</div>}

          {!res && !erro && (
            <div className="card empty">
              Cole um relato ou escolha um dos exemplos embaixo do campo, e clique em “Analisar relato”. O resultado aparece aqui e o relato entra no grafo abaixo.
            </div>
          )}

          {res && (
            <div className="card">
              <div className="card-head">
                <h2>{gid ? `Pertence à quadrilha ${nomeGrupo || gid}` : 'Caso novo: nenhuma quadrilha conhecida'}</h2>
                <ChipConfianca nivel={gid ? res.confianca : 'baixa'} />
              </div>

              {res.extracao_por_regras && (
                <p className="muted small">
                  A IA não respondeu e o relato foi lido por regras simples. O resultado é preliminar: as regras não
                  sabem qual telefone é do golpista; confira as pistas antes de agir.
                </p>
              )}

              <div className="resultado-motivos">
                <strong>Por que:</strong>
                <ul className="clean" style={{ marginTop: 6 }}>
                  {res.motivos.map((m, idx) => (
                    <li key={idx}>{m}</li>
                  ))}
                </ul>
              </div>

              {res.extracao && (
                <div className="extracao-resumo muted small" style={{ marginTop: 12 }}>
                  <span>
                    Chaves Pix encontradas:{' '}
                    <strong>{res.extracao.chaves_pix?.length || 0}</strong>
                  </span>
                  <span> · </span>
                  <span>
                    Telefones do golpista:{' '}
                    <strong>{res.extracao.telefones_golpista?.length || 0}</strong>
                  </span>
                  {res.extracao.canal?.valor && (
                    <>
                      <span> · </span>
                      <span>Canal: <strong>{res.extracao.canal.valor}</strong></span>
                    </>
                  )}
                </div>
              )}

              {gid ? (
                <button
                  type="button"
                  className="btn dark sm"
                  style={{ marginTop: 16 }}
                  onClick={() => abrirGrupo(gid)}
                >
                  Abrir a quadrilha →
                </button>
              ) : (
                <p className="muted small" style={{ marginTop: 12 }}>
                  Nenhuma chave Pix, telefone ou perfil em comum com as quadrilhas conhecidas. O Cooper não força a ligação: o caso segue para análise individual.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="graph-wrap" style={{ marginTop: 24 }}>
        <Graph nos={grafo?.nos} arestas={grafo?.arestas} grupos={base?.grupos} mini={false} onGrupo={abrirGrupo} />
        <Legenda completo />
      </div>
    </>
  )
}
