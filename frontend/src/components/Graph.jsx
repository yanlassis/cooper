import { useEffect, useRef, useState } from 'react'
import cytoscape from 'cytoscape'

const COBALTO = '#2a45e0'
const TINTA = '#0c1424'
const RISCO = '#d6453d'
const RISCO_TXT = '#b8322b'

const estilo = [
  // Caixas suaves de agrupamento (compound nodes)
  {
    selector: 'node[tipo = "cluster"]',
    style: {
      shape: 'round-rectangle',
      'background-color': '#f8fafc',
      'background-opacity': 0.92,
      'border-width': 1.2,
      'border-color': '#dce3ee',
      padding: 26,
      label: 'data(rotulo)',
      color: TINTA,
      'font-size': 12.5,
      'font-family': 'Geist, sans-serif',
      'font-weight': 600,
      'text-valign': 'top',
      'text-halign': 'center',
      'text-margin-y': -10,
      'text-background-color': '#ffffff',
      'text-background-opacity': 0.95,
      'text-background-padding': 4,
      'text-background-shape': 'roundrectangle',
      'z-index': 1,
    },
  },
  {
    selector: 'node[tipo = "cluster"][?isIsoBox]',
    style: {
      'background-color': '#fef7f6',
      'border-color': '#f3ccc8',
      'border-style': 'dashed',
      color: RISCO_TXT,
      'font-weight': 500,
    },
  },
  {
    selector: 'node[tipo = "cluster"].active-cluster',
    style: {
      'background-color': '#f3f6ff',
      'border-color': COBALTO,
      'border-width': 1.8,
      color: COBALTO,
    },
  },
  // Nós de relato (pontos limpos com leve contorno branco)
  {
    selector: 'node[tipo = "relato"]',
    style: {
      width: 9,
      height: 9,
      'background-color': TINTA,
      'border-width': 1.5,
      'border-color': '#ffffff',
      label: '',
      'z-index': 10,
    },
  },
  {
    selector: 'node[tipo = "relato"][?iso]',
    style: {
      'background-color': RISCO,
      width: 10,
      height: 10,
      'border-width': 1.5,
      'border-color': '#ffffff',
    },
  },
  // Chaves Pix
  {
    selector: 'node[tipo = "chave"]',
    style: {
      width: 15,
      height: 15,
      'background-color': COBALTO,
      'border-width': 2.5,
      'border-color': '#ffffff',
      label: '',
      'z-index': 15,
    },
  },
  // Chave com alerta de possível laranja (detalhes no hover para não poluir)
  {
    selector: 'node[status = "laranja_provavel"]',
    style: {
      width: 19,
      height: 19,
      'background-color': RISCO,
      'border-width': 3.5,
      'border-color': '#fde9e7',
      label: '',
      'z-index': 20,
    },
  },
  // Traços de infraestrutura (telefone / link / perfil)
  {
    selector: 'node[tipo = "telefone"], node[tipo = "traco"]',
    style: {
      shape: 'diamond',
      width: 19,
      height: 19,
      'background-color': COBALTO,
      'border-width': 2,
      'border-color': '#ffffff',
      label: '',
      'z-index': 18,
    },
  },
  // Relato novo (tela RelatoNovo)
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
      'font-family': 'Geist, sans-serif',
      'font-weight': 600,
      'text-valign': 'top',
      'text-margin-y': -8,
      'text-background-color': '#ffffff',
      'text-background-opacity': 0.96,
      'text-background-padding': 4,
      'text-background-shape': 'roundrectangle',
      'z-index': 30,
    },
  },
  {
    selector: 'node[?novo][?iso]',
    style: {
      'background-color': RISCO,
      'border-color': '#f6c2bd',
    },
  },
  // Arestas no estilo de link analysis: relato -> pista em linha sólida com gradiente (cinza no
  // relato, cobalto na pista); ligação por traço (relato <-> relato) é uma curva pontilhada discreta
  // que acende no hover.
  {
    selector: 'edge',
    style: {
      width: 1.3,
      'curve-style': 'bezier',
      'line-cap': 'round',
      'line-fill': 'linear-gradient',
      'line-gradient-stop-colors': '#c3cbd8 #2a45e0',
      'line-gradient-stop-positions': '0% 100%',
      opacity: 0.5,
      'z-index': 5,
    },
  },
  { selector: 'edge[tipo = "telefone"]', style: { width: 1.6, opacity: 0.7 } },
  {
    selector: 'edge[tipo = "traco"]',
    style: {
      'curve-style': 'unbundled-bezier',
      'control-point-distances': 26,
      'control-point-weights': 0.5,
      'line-fill': 'solid',
      'line-color': '#6f86ff',
      'line-style': 'dashed',
      'line-dash-pattern': [1, 5],
      width: 1.6,
      opacity: 0.32,
    },
  },
  { selector: 'edge[confianca = "baixa"]', style: { opacity: 0.2 } },
  // Estados interativos (spotlight no hover)
  {
    selector: '.dim',
    style: {
      opacity: 0.14,
    },
  },
  {
    selector: 'edge.active-edge',
    style: {
      opacity: 1,
      width: 2.2,
      'line-gradient-stop-colors': '#6f86ff #2a45e0',
      'z-index': 25,
    },
  },
  {
    selector: 'edge.active-edge[tipo = "traco"]',
    style: { 'line-color': COBALTO, 'line-dash-pattern': [2, 4], opacity: 0.95 },
  },
  {
    selector: 'node.active-node',
    style: {
      'border-width': 3,
      'border-color': COBALTO,
      'z-index': 28,
    },
  },
]

function shortLabel(text, max = 30) {
  if (!text) return ''
  return text.length > max ? text.slice(0, max - 1) + '…' : text
}

/**
 * Calcula um layout radial/concêntrico limpo por cluster + zona organizada de isolados,
 * ordenando relatos pelo ângulo do seu hub para evitar cruzamentos de arestas.
 */
function buildCleanElements(nos = [], arestas = [], grupos = []) {
  const gruposById = new Map((grupos || []).map((g) => [g.id, g]))
  const clusterMap = new Map()
  const isolados = []
  let novoNode = null

  nos.forEach((n) => {
    const gid = n.grupo || n.grupo_id || null
    if (n.novo) {
      novoNode = { ...n, gid }
      return
    }
    if (!gid) {
      isolados.push(n)
      return
    }
    if (!clusterMap.has(gid)) {
      clusterMap.set(gid, { hubs: [], relatos: [] })
    }
    const bucket = clusterMap.get(gid)
    if (n.tipo === 'relato') bucket.relatos.push(n)
    else bucket.hubs.push(n)
  })

  // Ordena clusters do maior para o menor para destacar as quadrilhas principais
  const clusterIds = Array.from(clusterMap.keys()).sort((a, b) => {
    const ca = clusterMap.get(a)
    const cb = clusterMap.get(b)
    return cb.relatos.length - ca.relatos.length
  })

  const manySmall = clusterIds.length > 6
  const cols = manySmall
    ? Math.ceil(Math.sqrt(clusterIds.length))
    : Math.min(Math.max(clusterIds.length, 1), clusterIds.length <= 4 ? 2 : 3)
  const cellW = manySmall ? 240 : 370
  const cellH = manySmall ? 220 : 320

  // Mapa de adjacência para agrupar relatos junto à chave/hub correspondente
  const adj = new Map()
  ;(arestas || []).forEach((e) => {
    const a = e.de || e.origem
    const b = e.para || e.destino
    if (!adj.has(a)) adj.set(a, [])
    if (!adj.has(b)) adj.set(b, [])
    adj.get(a).push(b)
    adj.get(b).push(a)
  })

  const positionedNodes = []
  const parentNodes = []
  const clusterCenters = new Map()

  clusterIds.forEach((gid, idx) => {
    const { hubs, relatos } = clusterMap.get(gid)
    const cx = (idx % cols) * cellW + cellW / 2
    const cy = Math.floor(idx / cols) * cellH + cellH / 2
    clusterCenters.set(gid, { cx, cy })

    const gMeta = gruposById.get(gid)
    const parentId = `cluster:${gid}`
    const tituloBase = gMeta?.rotulo || `Grupo ${gid}`
    const rotulo = manySmall
      ? `${shortLabel(tituloBase, 20)} (${relatos.length})`
      : `${shortLabel(tituloBase, 34)} · ${gMeta?.n_relatos ?? relatos.length} relatos`

    parentNodes.push({
      group: 'nodes',
      data: {
        id: parentId,
        tipo: 'cluster',
        grupo: gid,
        rotulo,
        nRelatos: gMeta?.n_relatos ?? relatos.length,
        prejuizo: gMeta?.prejuizo ?? null,
        isIsoBox: false,
      },
    })

    // 1. Posiciona infraestrutura no miolo e chaves Pix num anel interno uniforme
    const infra = hubs.filter((h) => h.tipo === 'telefone' || h.tipo === 'traco')
    const chaves = hubs.filter((h) => h.tipo !== 'telefone' && h.tipo !== 'traco')
    const hubAngle = new Map()

    infra.forEach((h, i) => {
      const r = infra.length === 1 ? 0 : 22
      const ang = (i / Math.max(infra.length, 1)) * 2 * Math.PI - Math.PI / 2
      hubAngle.set(h.id, ang)
      positionedNodes.push({
        group: 'nodes',
        data: {
          id: h.id,
          parent: parentId,
          tipo: h.tipo,
          grupo: gid,
          rotulo: h.rotulo || '',
          status: h.status || null,
          iso: false,
          novo: false,
        },
        position: { x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r },
      })
    })

    const chaveR = chaves.length === 0 ? 0 : chaves.length === 1 && infra.length === 0 ? 0 : manySmall ? 30 : 46
    chaves.forEach((h, i) => {
      const ang = (i / Math.max(chaves.length, 1)) * 2 * Math.PI - Math.PI / 2
      hubAngle.set(h.id, ang)
      positionedNodes.push({
        group: 'nodes',
        data: {
          id: h.id,
          parent: parentId,
          tipo: h.tipo,
          grupo: gid,
          rotulo: h.rotulo || '',
          status: h.status || null,
          iso: false,
          novo: false,
        },
        position: { x: cx + Math.cos(ang) * chaveR, y: cy + Math.sin(ang) * chaveR },
      })
    })

    // 2. Ordena relatos pelo ângulo do hub conectado (evita cruzamento de linhas)
    const sortedRelatos = [...relatos].sort((a, b) => {
      const ha = (adj.get(a.id) || []).find((nb) => hubAngle.has(nb))
      const hb = (adj.get(b.id) || []).find((nb) => hubAngle.has(nb))
      const aa = ha != null ? hubAngle.get(ha) : 99
      const ab = hb != null ? hubAngle.get(hb) : 99
      return aa - ab || a.id.localeCompare(b.id)
    })

    const maxPerRing = manySmall ? 14 : 26
    const baseOuterR = manySmall ? 64 : Math.max(92, chaveR + 52)
    sortedRelatos.forEach((rNode, i) => {
      const ringIdx = Math.floor(i / maxPerRing)
      const inRingCount =
        ringIdx === Math.floor((sortedRelatos.length - 1) / maxPerRing)
          ? sortedRelatos.length - ringIdx * maxPerRing
          : maxPerRing
      const posInRing = i % maxPerRing
      const ang = (posInRing / Math.max(inRingCount, 1)) * 2 * Math.PI - Math.PI / 2 + ringIdx * 0.14
      const rad = baseOuterR + ringIdx * 22
      positionedNodes.push({
        group: 'nodes',
        data: {
          id: rNode.id,
          parent: parentId,
          tipo: 'relato',
          grupo: gid,
          rotulo: rNode.rotulo || rNode.id,
          status: null,
          iso: false,
          novo: false,
        },
        position: { x: cx + Math.cos(ang) * rad, y: cy + Math.sin(ang) * rad },
      })
    })
  })

  // 3. Zona organizada para relatos isolados à direita
  const isoParentId = 'cluster:__isolados__'
  const isoStartX = cols * cellW + 70
  const isoStartY = 64

  if (isolados.length > 0 || (novoNode && !novoNode.gid)) {
    const totalIso = isolados.length + (novoNode && !novoNode.gid ? 1 : 0)
    parentNodes.push({
      group: 'nodes',
      data: {
        id: isoParentId,
        tipo: 'cluster',
        grupo: null,
        rotulo: `Casos isolados · ${totalIso}`,
        isIsoBox: true,
      },
    })

    const isoCols = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(isolados.length))))
    const spacing = 32
    isolados.forEach((n, j) => {
      positionedNodes.push({
        group: 'nodes',
        data: {
          id: n.id,
          parent: isoParentId,
          tipo: 'relato',
          grupo: null,
          rotulo: n.rotulo || n.id,
          status: null,
          iso: true,
          novo: false,
        },
        position: {
          x: isoStartX + (j % isoCols) * spacing,
          y: isoStartY + Math.floor(j / isoCols) * spacing,
        },
      })
    })
  }

  // 4. Relato novo (se presente na tela RelatoNovo)
  if (novoNode) {
    const center = novoNode.gid ? clusterCenters.get(novoNode.gid) : null
    const pos = center
      ? { x: center.cx + 115, y: center.cy - 95 }
      : { x: isoStartX + 48, y: isoStartY - 36 }
    positionedNodes.push({
      group: 'nodes',
      data: {
        id: novoNode.id,
        parent: novoNode.gid ? `cluster:${novoNode.gid}` : isoParentId,
        tipo: 'relato',
        grupo: novoNode.gid,
        rotulo: novoNode.rotulo || 'seu relato',
        status: null,
        iso: !novoNode.gid,
        novo: true,
      },
      position: pos,
    })
  }

  const existentes = new Set(positionedNodes.map((n) => n.data.id))
  const edges = (arestas || [])
    .filter((e) => existentes.has(e.de || e.origem) && existentes.has(e.para || e.destino))
    .map((e, i) => ({
      group: 'edges',
      data: {
        id: `e${i}-${e.de || e.origem}-${e.para || e.destino}`,
        source: e.de || e.origem,
        target: e.para || e.destino,
        tipo: e.tipo,
        confianca: e.confianca,
      },
    }))

  return { parentNodes, positionedNodes, edges }
}

export default function Graph({ nos, arestas, grupos, onGrupo, mini = false }) {
  const boxRef = useRef(null)
  const cyRef = useRef(null)
  const onGrupoRef = useRef(onGrupo)
  onGrupoRef.current = onGrupo
  const [hoverInfo, setHoverInfo] = useState(null)

  useEffect(() => {
    const cy = cytoscape({
      container: boxRef.current,
      elements: [],
      style: estilo,
      userZoomingEnabled: true,
      userPanningEnabled: true,
      minZoom: 0.28,
      maxZoom: 2.8,
      boxSelectionEnabled: false,
      autoungrabify: true,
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

      // Spotlight elegante: atenua o que não pertence ao grupo/nó focado
      cy.elements().removeClass('dim active-cluster active-edge active-node')
      if (data.tipo === 'cluster') {
        if (data.grupo) {
          const clusterEles = cy.elements().filter((el) => {
            const d = el.data()
            if (el.isNode()) return d.grupo === data.grupo
            return el.source().data('grupo') === data.grupo && el.target().data('grupo') === data.grupo
          })
          cy.elements().not(clusterEles).addClass('dim')
          node.addClass('active-cluster')
          clusterEles.edges().addClass('active-edge')
        }
      } else if (data.grupo) {
        const gid = data.grupo
        const clusterNode = cy.getElementById(`cluster:${gid}`)
        const neighborhood = node.closedNeighborhood()
        const clusterEles = cy.elements().filter((el) => {
          const d = el.data()
          if (el.isNode()) return d.grupo === gid
          return el.source().data('grupo') === gid && el.target().data('grupo') === gid
        })
        cy.elements().not(clusterEles).addClass('dim')
        if (clusterNode.nonempty()) clusterNode.addClass('active-cluster')
        node.addClass('active-node')
        neighborhood.edges().addClass('active-edge')
      }

      setHoverInfo({
        id: data.id,
        tipo: data.tipo,
        rotulo: data.rotulo,
        grupo: data.grupo,
        status: data.status,
        isIsoBox: data.isIsoBox,
      })
    })

    cy.on('mouseout', 'node', () => {
      boxRef.current.style.cursor = 'default'
      cy.elements().removeClass('dim active-cluster active-edge active-node')
      setHoverInfo(null)
    })

    // quando a área do grafo muda de tamanho, reenquadra tudo
    let tReenq = null
    const ro = new ResizeObserver(() => {
      cy.resize()
      clearTimeout(tReenq)
      tReenq = setTimeout(() => cy.elements().length && cy.fit(undefined, 36), 120)
    })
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
    cy.elements().removeClass('dim active-cluster active-edge active-node')

    const { parentNodes, positionedNodes, edges } = buildCleanElements(nos, arestas, grupos)

    // Guarda posições anteriores dos nós folha para animar a reorganização entre modos
    const oldPos = new Map()
    cy.nodes().forEach((n) => {
      if (n.data('tipo') !== 'cluster') {
        oldPos.set(n.id(), { ...n.position() })
      }
    })
    const primeira = oldPos.size === 0

    cy.batch(() => {
      cy.elements().remove()
      cy.add(parentNodes)
      cy.add(
        positionedNodes.map((n) => ({
          ...n,
          position: !primeira && oldPos.has(n.data.id) ? oldPos.get(n.data.id) : n.position,
        })),
      )
      cy.add(edges)
    })

    if (primeira) {
      cy.fit(undefined, 36)
    } else {
      positionedNodes.forEach((n) => {
        const el = cy.getElementById(n.data.id)
        if (el.nonempty()) {
          el.animate({ position: n.position }, { duration: 480, easing: 'ease-in-out-cubic' })
        }
      })
      // enquadra depois que os nós chegam às posições novas (antes enquadrava as antigas e cortava)
      setTimeout(() => {
        if (cyRef.current === cy) cy.animate({ fit: { eles: cy.elements(), padding: 36 } }, { duration: 320, easing: 'ease-in-out-cubic' })
      }, 500)
    }
  }, [nos, arestas, grupos])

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
    if (cy) cy.animate({ fit: { eles: cy.elements(), padding: 36 } }, { duration: 350 })
  }

  return (
    <div className="graph-container">
      <div ref={boxRef} className={'graph' + (mini ? ' mini' : '')} />
      <div className="graph-controls">
        <button type="button" onClick={zoomIn} title="Aproximar">+</button>
        <button type="button" onClick={zoomOut} title="Afastar">−</button>
        <button type="button" onClick={fitView} title="Enquadrar grafo">⤢</button>
      </div>
      {!hoverInfo && !mini && (
        <div className="graph-hint">
          Passe o mouse para destacar um grupo · clique para abrir a investigação
        </div>
      )}
      {hoverInfo && (
        <div className="graph-tooltip">
          <strong>
            {hoverInfo.tipo === 'cluster'
              ? hoverInfo.rotulo
              : hoverInfo.tipo === 'relato'
                ? `Relato ${hoverInfo.id}`
                : hoverInfo.tipo === 'chave'
                  ? `Chave Pix · ${hoverInfo.rotulo || hoverInfo.id}`
                  : `Infraestrutura · ${hoverInfo.rotulo || hoverInfo.id}`}
          </strong>
          {hoverInfo.status === 'laranja_provavel' && (
            <span className="tooltip-tag risco">Laranja provável</span>
          )}
          {hoverInfo.grupo && (
            <span className="tooltip-grupo">Clique para investigar →</span>
          )}
        </div>
      )}
    </div>
  )
}
