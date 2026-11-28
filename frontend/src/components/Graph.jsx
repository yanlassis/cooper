import { useEffect, useRef, useState } from 'react'
import cytoscape from 'cytoscape'

const COBALTO = '#2a45e0'
const TINTA = '#0c1424'
const RISCO = '#d6453d'
const RISCO_TXT = '#b8322b'

const estilo = [
  {
    selector: 'node',
    style: {
      width: 8,
      height: 8,
      'background-color': TINTA,
      'border-width': 0,
      label: '',
    },
  },
  {
    selector: 'node[?iso]',
    style: {
      'background-color': RISCO,
      width: 9,
      height: 9,
    },
  },
  {
    selector: 'node[tipo = "chave"]',
    style: {
      width: 15,
      height: 15,
      'background-color': COBALTO,
    },
  },
  {
    selector: 'node[status = "laranja_provavel"]',
    style: {
      width: 20,
      height: 20,
      'background-color': RISCO,
      'border-width': 3,
      'border-color': '#fde9e7',
      label: 'data(rotulo)',
      color: RISCO_TXT,
      'font-size': 11,
      'font-family': 'Geist Mono, monospace',
      'font-weight': 600,
      'text-valign': 'bottom',
      'text-margin-y': 6,
      'text-background-color': '#fff',
      'text-background-opacity': 0.9,
      'text-background-padding': 2,
    },
  },
  {
    selector: 'node[tipo = "telefone"], node[tipo = "traco"]',
    style: {
      shape: 'diamond',
      width: 22,
      height: 22,
      'background-color': COBALTO,
      label: 'data(rotulo)',
      color: TINTA,
      'font-size': 12,
      'font-family': 'Geist, sans-serif',
      'font-weight': 500,
      'text-valign': 'bottom',
      'text-margin-y': 6,
      'text-background-color': '#fff',
      'text-background-opacity': 0.9,
      'text-background-padding': 3,
    },
  },
  {
    selector: 'node[?novo]',
    style: {
      width: 18,
      height: 18,
      'background-color': COBALTO,
      'border-width': 4,
      'border-color': '#c3ccff',
      label: 'data(rotulo)',
      color: TINTA,
      'font-size': 13,
      'font-weight': 600,
      'text-valign': 'top',
      'text-margin-y': -8,
      'text-background-color': '#fff',
      'text-background-opacity': 0.95,
      'text-background-padding': 3,
    },
  },
  {
    selector: 'node[?novo][?iso]',
    style: {
      'background-color': RISCO,
      'border-color': '#f6c2bd',
    },
  },
  {
    selector: 'edge',
    style: {
      width: 1.2,
      'line-color': '#b4bdcb',
      'curve-style': 'straight',
      opacity: 0.75,
    },
  },
  {
    selector: 'edge[tipo = "traco"], edge[tipo = "telefone"]',
    style: {
      'line-style': 'dashed',
      'line-dash-pattern': [5, 4],
      'line-color': COBALTO,
      width: 1.8,
      opacity: 0.9,
    },
  },
  {
    selector: 'edge[confianca = "baixa"]',
    style: {
      opacity: 0.35,
      'line-style': 'dashed',
    },
  },
  {
    selector: '.highlighted',
    style: {
      'border-width': 3,
      'border-color': COBALTO,
    },
  },
  {
    selector: '.fade',
    style: {
      opacity: 0.15,
    },
  },
]

export default function Graph({ nos, arestas, onGrupo, mini = false }) {
  const boxRef = useRef(null)
  const cyRef = useRef(null)
  const onGrupoRef = useRef(onGrupo)
  onGrupoRef.current = onGrupo
  const [hoverNode, setHoverNode] = useState(null)

  useEffect(() => {
    const cy = cytoscape({
      container: boxRef.current,
      elements: [],
      style: estilo,
      userZoomingEnabled: true,
      userPanningEnabled: true,
      minZoom: 0.3,
      maxZoom: 3,
      boxSelectionEnabled: false,
    })
    cyRef.current = cy

    cy.on('tap', 'node', (ev) => {
      const g = ev.target.data('grupo')
      if (g && onGrupoRef.current) onGrupoRef.current(g)
    })

    cy.on('mouseover', 'node', (ev) => {
      const node = ev.target
      const data = node.data()
      if (data.grupo) {
        boxRef.current.style.cursor = 'pointer'
      }
      setHoverNode({
        id: data.id,
        tipo: data.tipo,
        rotulo: data.rotulo,
        grupo: data.grupo,
        status: data.status,
      })
    })

    cy.on('mouseout', 'node', () => {
      boxRef.current.style.cursor = 'default'
      setHoverNode(null)
    })

    const ro = new ResizeObserver(() => cy.resize())
    ro.observe(boxRef.current)

    return () => {
      ro.disconnect()
      cy.destroy()
      cyRef.current = null
    }
  }, [])

  useEffect(() => {
    const cy = cyRef.current
    if (!cy || !nos) return

    // Cliques rápidos na alternância: para qualquer animação em curso antes de atualizar
    cy.stop(true)
    cy.elements().stop(true)

    const ids = new Set(nos.map((n) => n.id))

    cy.batch(() => {
      cy.edges().remove()
      cy.nodes().filter((n) => !ids.has(n.id())).remove()
    })

    const primeira = cy.nodes().length === 0

    nos.forEach((n) => {
      const data = {
        id: n.id,
        tipo: n.tipo,
        grupo: n.grupo || n.grupo_id || null,
        rotulo: n.rotulo || '',
        status: n.status || null,
        iso: n.tipo === 'relato' && !(n.grupo || n.grupo_id),
        novo: !!n.novo,
      }
      const ex = cy.getElementById(n.id)
      if (ex.nonempty()) {
        ex.data(data)
        if (primeira) {
          ex.position({ x: n.x, y: n.y })
        } else {
          ex.animate(
            { position: { x: n.x, y: n.y } },
            { duration: 700, easing: 'ease-in-out-cubic' },
          )
        }
      } else {
        cy.add({ group: 'nodes', data, position: { x: n.x, y: n.y } })
      }
    })

    const existentes = new Set(cy.nodes().map((n) => n.id()))
    cy.add(
      (arestas || [])
        .filter((e) => existentes.has(e.de) && existentes.has(e.para))
        .map((e, i) => ({
          group: 'edges',
          data: {
            id: `e${i}-${e.de}-${e.para}`,
            source: e.de,
            target: e.para,
            tipo: e.tipo,
            confianca: e.confianca,
          },
        })),
    )

    if (primeira) {
      cy.fit(undefined, 32)
    } else {
      cy.animate(
        { fit: { eles: cy.elements(), padding: 32 } },
        { duration: 700, easing: 'ease-in-out-cubic' },
      )
    }
  }, [nos, arestas])

  const zoomIn = () => {
    const cy = cyRef.current
    if (cy) cy.zoom({ level: cy.zoom() * 1.25, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } })
  }

  const zoomOut = () => {
    const cy = cyRef.current
    if (cy) cy.zoom({ level: cy.zoom() * 0.8, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } })
  }

  const fitView = () => {
    const cy = cyRef.current
    if (cy) cy.animate({ fit: { eles: cy.elements(), padding: 32 } }, { duration: 400 })
  }

  return (
    <div className="graph-container">
      <div ref={boxRef} className={'graph' + (mini ? ' mini' : '')} />
      <div className="graph-controls">
        <button type="button" onClick={zoomIn} title="Aproximar">+</button>
        <button type="button" onClick={zoomOut} title="Afastar">−</button>
        <button type="button" onClick={fitView} title="Enquadrar grafo">⤢</button>
      </div>
      {hoverNode && (
        <div className="graph-tooltip">
          <strong>
            {hoverNode.tipo === 'relato'
              ? `Relato ${hoverNode.id}`
              : hoverNode.tipo === 'chave'
                ? `Chave Pix: ${hoverNode.rotulo || hoverNode.id}`
                : `Infraestrutura: ${hoverNode.rotulo || hoverNode.id}`}
          </strong>
          {hoverNode.status === 'laranja_provavel' && (
            <span className="tooltip-tag risco">⚠️ Laranja provável</span>
          )}
          {hoverNode.grupo && (
            <span className="tooltip-grupo">Grupo {hoverNode.grupo} (clique para abrir)</span>
          )}
        </div>
      )}
    </div>
  )
}
