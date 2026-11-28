import { useEffect, useRef, useState } from 'react'
import cytoscape from 'cytoscape'
import { brl } from '../api.js'

// Grafo no estilo "graph view" do Obsidian: fundo escuro, nós que brilham, física orgânica,
// rótulos que aparecem com o zoom e vizinhança acesa no hover.
// Clique num nó abre a "linha de raciocínio": o caminho que o Cooper fez até a quadrilha, passo a passo.

const C = {
  relato: '#c9d1e3',
  iso: '#e0796f',
  pista: '#6f86ff',
  infra: '#9fb0ff',
  risco: '#ff6b5e',
  aresta: '#33405f',
  acesa: '#8fa2ff',
  texto: '#aeb6c8',
}

const TRANS = {
  'transition-property': 'opacity, background-color, line-color, width, underlay-opacity, underlay-padding',
  'transition-duration': '0.35s',
}

const estilo = [
  {
    selector: 'node',
    style: {
      ...TRANS,
      width: 'mapData(peso, 0, 10, 7, 22)',
      height: 'mapData(peso, 0, 10, 7, 22)',
      'background-color': C.relato,
      'border-width': 0,
      'underlay-color': C.relato,
      'underlay-opacity': 0.12,
      'underlay-padding': 3,
      'underlay-shape': 'ellipse',
      label: 'data(rotulo)',
      color: C.texto,
      'font-size': 7,
      'font-family': 'Geist, Inter, system-ui, sans-serif',
      'min-zoomed-font-size': 11,
      'text-valign': 'bottom',
      'text-margin-y': 4,
    },
  },
  { selector: 'node[?iso]', style: { 'background-color': C.iso, 'underlay-color': C.iso, opacity: 0.75 } },
  {
    selector: 'node[tipo = "chave"]',
    style: { 'background-color': C.pista, 'underlay-color': C.pista, 'underlay-opacity': 0.25, 'font-family': 'Geist Mono, monospace' },
  },
  {
    selector: 'node[tipo = "telefone"], node[tipo = "traco"]',
    style: {
      shape: 'diamond',
      'background-color': C.infra,
      'underlay-color': C.infra,
      'underlay-opacity': 0.25,
      'font-family': 'Geist Mono, monospace',
    },
  },
  {
    selector: 'node[status = "laranja_provavel"]',
    style: { 'background-color': C.risco, 'underlay-color': C.risco, 'underlay-opacity': 0.4, 'underlay-padding': 6 },
  },
  {
    selector: 'node[?novo]',
    style: {
      'background-color': '#ffffff',
      'underlay-color': C.pista,
      'underlay-opacity': 0.6,
      'underlay-padding': 9,
      'min-zoomed-font-size': 0,
      'font-size': 10,
      color: '#ffffff',
    },
  },
  {
    selector: 'edge',
    style: {
      ...TRANS,
      width: 0.8,
      'line-color': C.aresta,
      'curve-style': 'straight',
      opacity: 0.8,
    },
  },
  {
    selector: 'edge[tipo = "traco"]',
    style: { 'line-style': 'dashed', 'line-dash-pattern': [4, 4], 'line-color': '#4b5fc4' },
  },
  { selector: 'edge[confianca = "baixa"]', style: { opacity: 0.35 } },
  // hover: vizinhança acesa, o resto some
  { selector: '.fade', style: { opacity: 0.07 } },
  {
    selector: 'node.hl',
    style: { 'underlay-opacity': 0.45, 'underlay-padding': 6, 'min-zoomed-font-size': 0, 'font-size': 9, color: '#ffffff' },
  },
  { selector: 'edge.hl', style: { 'line-color': C.acesa, width: 1.6, opacity: 1 } },
  // linha de raciocínio
  {
    selector: 'node.trilha',
    style: { 'underlay-opacity': 0.55, 'underlay-padding': 7, 'min-zoomed-font-size': 0, 'font-size': 9, color: '#ffffff' },
  },
  { selector: 'node.foco', style: { 'border-width': 2, 'border-color': '#ffffff', 'underlay-padding': 11, 'underlay-opacity': 0.7 } },
  { selector: 'edge.trilha', style: { 'line-color': '#dfe5ff', width: 1.8, opacity: 1 } },
]

const ROTULO_TIPO = { chave: 'Chave Pix', telefone: 'Telefone', traco: 'Traço' }

function montarTrilha(cy, no, grupos) {
  const g = no.data('grupo')
  const info = (grupos || []).find((x) => x.id === g)
  const grupoEles = g ? cy.nodes().filter((n) => n.data('grupo') === g) : cy.collection()
  const conclusao = g
    ? {
        tipo: 'fim',
        titulo: info?.rotulo || `Quadrilha ${g}`,
        texto: info
          ? `${info.n_relatos} vítimas · ${brl(info.prejuizo)} de prejuízo somado. Casos que o banco via separados viram uma investigação.`
          : 'Os casos que o banco via separados viram uma investigação só.',
        grupo: g,
        eles: grupoEles.union(grupoEles.edgesWith(grupoEles)),
      }
    : {
        tipo: 'novo',
        titulo: 'Caso novo',
        texto: 'Nenhuma pista forte em comum com outro relato. O Cooper não inventa ligação: o caso segue para o analista.',
        eles: no,
      }

  if (no.data('tipo') === 'relato') {
    const pistas = no.neighborhood('node').filter((n) => n.data('tipo') !== 'relato')
    const porTraco = no.neighborhood('node').filter((n) => n.data('tipo') === 'relato')
    const outros = pistas.neighborhood('node').filter((n) => n.data('tipo') === 'relato').difference(no).union(porTraco)
    const e2 = no.edgesWith(pistas)
    const e3 = pistas.connectedEdges().union(no.edgesWith(porTraco))
    return [
      {
        titulo: `Relato ${no.id()}`,
        texto: 'Uma vítima conta o golpe com as próprias palavras, em texto livre.',
        eles: no,
      },
      {
        titulo: 'Pistas que o LLM extraiu',
        texto: pistas.length
          ? 'Cada pista vem com o trecho do relato que prova de onde saiu.'
          : 'Nenhuma chave ou telefone que se repita em outro relato.',
        itens: pistas.map((p) => ({
          rotulo: ROTULO_TIPO[p.data('tipo')] || 'Pista',
          valor: p.data('rotulo'),
          risco: p.data('status') === 'laranja_provavel',
        })),
        eles: no.union(pistas).union(e2),
      },
      {
        titulo: 'Quem mais deixou a mesma digital',
        texto: outros.length
          ? `${outros.length} outro${outros.length > 1 ? 's' : ''} relato${outros.length > 1 ? 's' : ''} cita${outros.length > 1 ? 'm' : ''} as mesmas pistas` +
            (porTraco.length ? `, ${porTraco.length} pelos traços da conversa (nome, protocolo, link).` : '.') +
            ' A quadrilha troca de conta, mas não troca de conversa.'
          : 'Ninguém mais citou essas pistas.',
        eles: no.union(pistas).union(outros).union(e3),
      },
      conclusao,
    ]
  }

  const relatos = no.neighborhood('node').filter((n) => n.data('tipo') === 'relato')
  const laranja = no.data('status') === 'laranja_provavel'
  return [
    {
      titulo: `${ROTULO_TIPO[no.data('tipo')] || 'Pista'} ${no.data('rotulo')}`,
      texto: laranja
        ? 'Recebeu de várias vítimas em poucos dias: possível conta laranja. É pista, não culpa: revisar antes de qualquer bloqueio.'
        : 'Uma pista que o LLM tirou do texto das vítimas.',
      risco: laranja,
      eles: no,
    },
    {
      titulo: `${relatos.length} vítima${relatos.length !== 1 ? 's' : ''} citaram esta pista`,
      texto: 'Cada uma contou o golpe sozinha, sem saber das outras.',
      eles: no.union(relatos).union(no.connectedEdges()),
    },
    conclusao,
  ]
}

export default function Graph({ nos, arestas, onGrupo, grupos, mini = false }) {
  const boxRef = useRef(null)
  const cyRef = useRef(null)
  const layoutRef = useRef(null)
  const onGrupoRef = useRef(onGrupo)
  const gruposRef = useRef(grupos)
  const trilhaRef = useRef(null)
  onGrupoRef.current = onGrupo
  gruposRef.current = grupos
  const [hoverNode, setHoverNode] = useState(null)
  const [trilha, setTrilha] = useState(null) // { passos, etapa }
  trilhaRef.current = trilha

  // ---------- criação ----------
  useEffect(() => {
    const cy = cytoscape({
      container: boxRef.current,
      elements: [],
      style: estilo,
      minZoom: 0.25,
      maxZoom: 4,
      boxSelectionEnabled: false,
      wheelSensitivity: 0.25,
    })
    cyRef.current = cy
    if (import.meta.env.DEV && !mini) window.__cy = cy // só em desenvolvimento, para testes

    const limparHover = () => cy.elements().removeClass('fade hl')

    cy.on('mouseover', 'node', (ev) => {
      const n = ev.target
      boxRef.current.style.cursor = 'pointer'
      setHoverNode({ id: n.id(), tipo: n.data('tipo'), rotulo: n.data('rotulo'), grupo: n.data('grupo'), status: n.data('status') })
      if (trilhaRef.current) return
      const viz = n.closedNeighborhood()
      cy.batch(() => {
        cy.elements().addClass('fade')
        viz.removeClass('fade').addClass('hl')
      })
    })
    cy.on('mouseout', 'node', () => {
      boxRef.current.style.cursor = 'default'
      setHoverNode(null)
      if (!trilhaRef.current) limparHover()
    })
    cy.on('tap', 'node', (ev) => {
      limparHover()
      setTrilha({ passos: montarTrilha(cy, ev.target, gruposRef.current), etapa: 0, foco: ev.target.id() })
    })
    cy.on('tap', (ev) => {
      if (ev.target === cy) setTrilha(null)
    })

    const ro = new ResizeObserver(() => cy.resize())
    ro.observe(boxRef.current)
    return () => {
      ro.disconnect()
      layoutRef.current?.stop()
      cy.destroy()
      cyRef.current = null
    }
  }, [])

  // ---------- dados + física ----------
  useEffect(() => {
    const cy = cyRef.current
    if (!cy || !nos) return
    setTrilha(null)
    layoutRef.current?.stop()
    cy.stop(true)
    cy.elements().stop(true)

    const ids = new Set(nos.map((n) => n.id))
    const primeira = cy.nodes().length === 0
    cy.batch(() => {
      cy.edges().remove()
      cy.nodes().filter((n) => !ids.has(n.id())).remove()
      nos.forEach((n) => {
        const data = {
          id: n.id,
          tipo: n.tipo,
          grupo: n.grupo || n.grupo_id || null,
          rotulo: n.rotulo || '',
          status: n.status || null,
          iso: n.tipo === 'relato' && !(n.grupo || n.grupo_id),
          novo: !!n.novo,
          peso: 0,
        }
        const ex = cy.getElementById(n.id)
        if (ex.nonempty()) ex.data(data)
        else cy.add({ group: 'nodes', data, position: { x: n.x || 0, y: n.y || 0 } })
      })
      const existentes = new Set(cy.nodes().map((n) => n.id()))
      cy.add(
        (arestas || [])
          .filter((e) => existentes.has(e.de) && existentes.has(e.para))
          .map((e, i) => ({
            group: 'edges',
            data: { id: `e${i}-${e.de}-${e.para}`, source: e.de, target: e.para, tipo: e.tipo, confianca: e.confianca },
          })),
      )
      cy.nodes().forEach((n) => n.data('peso', n.degree(false)))
    })

    const layout = cy.layout({
      name: 'cose',
      animate: primeira ? false : 'end',
      animationDuration: 900,
      animationEasing: 'ease-in-out-cubic',
      randomize: primeira,
      fit: true,
      padding: 40,
      nodeRepulsion: () => 9000,
      idealEdgeLength: (e) => (e.data('tipo') === 'traco' ? 70 : 45),
      edgeElasticity: () => 120,
      gravity: 0.9,
      numIter: 1500,
      componentSpacing: 60,
      nodeOverlap: 8,
    })
    // órfãos (relatos sem ligação) espalhados num anel em volta das quadrilhas, como no Obsidian,
    // em vez da fileira que o cose monta para componentes soltos
    layout.one('layoutstop', () => {
      const orfaos = cy.nodes().filter((n) => n.degree(false) === 0)
      const ligados = cy.nodes().difference(orfaos)
      if (!orfaos.length || !ligados.length) return
      const bb = ligados.boundingBox()
      const cx = (bb.x1 + bb.x2) / 2
      const cyy = (bb.y1 + bb.y2) / 2
      const rx = bb.w / 2 + 50
      const ry = bb.h / 2 + 50
      orfaos.forEach((n, i) => {
        const a = (i / orfaos.length) * Math.PI * 2 + (i % 2 ? 0.18 : -0.12)
        const j = 0.92 + ((i * 37) % 17) / 100
        const pos = { x: cx + Math.cos(a) * rx * j, y: cyy + Math.sin(a) * ry * j }
        if (primeira) n.position(pos)
        else n.animate({ position: pos }, { duration: 600, easing: 'ease-in-out-cubic' })
      })
      if (primeira) cy.fit(undefined, 40)
      else cy.animate({ fit: { eles: cy.elements(), padding: 40 } }, { duration: 600 })
    })
    layoutRef.current = layout
    layout.run()
  }, [nos, arestas])

  // ---------- linha de raciocínio: acende o grafo etapa por etapa ----------
  useEffect(() => {
    const cy = cyRef.current
    if (!cy) return
    if (!trilha) {
      cy.elements().removeClass('fade trilha foco hl')
      return
    }
    const ate = trilha.passos.slice(0, trilha.etapa + 1)
    const acesos = ate.reduce((acc, p) => acc.union(p.eles), cy.collection())
    cy.batch(() => {
      cy.elements().removeClass('trilha hl').addClass('fade')
      acesos.removeClass('fade').addClass('trilha')
      cy.elements().removeClass('foco')
      cy.getElementById(trilha.foco).addClass('foco')
    })
    // enquadra o que está aceso na área à direita do painel, com zoom limitado
    const bb = acesos.boundingBox()
    const W = cy.width()
    const H = cy.height()
    const painel = mini ? 0 : Math.min(340, W - 90) + 28
    const pad = 70
    const w = Math.max(W - painel - 2 * pad, 80)
    const h = Math.max(H - 2 * pad, 80)
    const z = Math.min(w / Math.max(bb.w, 1), h / Math.max(bb.h, 1), acesos.nodes().length > 1 ? 2.2 : 1.3)
    const pan = {
      x: painel + pad + (w - bb.w * z) / 2 - bb.x1 * z,
      y: pad + (h - bb.h * z) / 2 - bb.y1 * z,
    }
    cy.animate({ zoom: z, pan }, { duration: 650, easing: 'ease-in-out-cubic' })
    if (trilha.etapa < trilha.passos.length - 1) {
      const t = setTimeout(() => setTrilha((s) => (s ? { ...s, etapa: s.etapa + 1 } : s)), 1100)
      return () => clearTimeout(t)
    }
  }, [trilha, mini])

  const zoom = (f) => {
    const cy = cyRef.current
    if (cy) cy.animate({ zoom: { level: cy.zoom() * f, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } } }, { duration: 200 })
  }
  const enquadrar = () => {
    setTrilha(null)
    const cy = cyRef.current
    if (cy) cy.animate({ fit: { eles: cy.elements(), padding: 40 } }, { duration: 400 })
  }

  return (
    <div className="graph-container obs">
      <div ref={boxRef} className={'graph' + (mini ? ' mini' : '')} />
      <div className="graph-controls">
        <button type="button" onClick={() => zoom(1.25)} title="Aproximar">+</button>
        <button type="button" onClick={() => zoom(0.8)} title="Afastar">−</button>
        <button type="button" onClick={enquadrar} title="Enquadrar grafo">⤢</button>
      </div>

      {!trilha && !mini && <div className="obs-dica">Clique num relato ou numa chave para ver a linha de raciocínio</div>}

      {hoverNode && !trilha && (
        <div className="graph-tooltip">
          <strong>
            {hoverNode.tipo === 'relato'
              ? `Relato ${hoverNode.id}`
              : `${ROTULO_TIPO[hoverNode.tipo] || 'Pista'}: ${hoverNode.rotulo || hoverNode.id}`}
          </strong>
          {hoverNode.status === 'laranja_provavel' && <span className="tooltip-tag risco">laranja provável</span>}
          {hoverNode.grupo && <span className="tooltip-grupo">{hoverNode.grupo}</span>}
        </div>
      )}

      {trilha && (
        <aside className="raciocinio" aria-live="polite">
          <header>
            <div>
              <span className="r-kicker">Linha de raciocínio</span>
              <span className="r-sub">como o Cooper chegou aqui</span>
            </div>
            <button type="button" className="r-fechar" onClick={() => setTrilha(null)} title="Fechar">×</button>
          </header>
          <ol className="r-passos">
            {trilha.passos.map((p, i) => (
              <li
                key={i}
                className={
                  'r-passo' +
                  (i <= trilha.etapa ? ' on' : '') +
                  (i === trilha.etapa ? ' atual' : '') +
                  (p.tipo === 'fim' ? ' fim' : '') +
                  (p.tipo === 'novo' ? ' novo' : '') +
                  (p.risco ? ' risco' : '')
                }
                style={{ '--i': i }}
              >
                <span className="r-marco">{i + 1}</span>
                <div className="r-corpo">
                  <strong>{p.titulo}</strong>
                  <p>{p.texto}</p>
                  {p.itens?.length > 0 && (
                    <ul className="r-itens">
                      {p.itens.map((it, k) => (
                        <li key={k} className={it.risco ? 'risco' : ''}>
                          <span>{it.rotulo}</span>
                          <code>{it.valor}</code>
                          {it.risco && <em>laranja provável</em>}
                        </li>
                      ))}
                    </ul>
                  )}
                  {p.grupo && onGrupo && i <= trilha.etapa && (
                    <button type="button" className="r-abrir" onClick={() => onGrupo(p.grupo)}>
                      Abrir quadrilha e dossiê →
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ol>
          {trilha.etapa >= trilha.passos.length - 1 && (
            <button type="button" className="r-refazer" onClick={() => setTrilha((s) => ({ ...s, etapa: 0 }))}>
              ↺ refazer o caminho
            </button>
          )}
        </aside>
      )}
    </div>
  )
}
