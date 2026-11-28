// Grafo do hero: os nós e arestas reais de GET /grupos (x, y vêm do backend) desenhados em canvas 2D.
// Relatos começam soltos e as arestas acendem grupo a grupo até fechar as quadrilhas; depois pulsos
// correm pelas ligações e, de tempos em tempos, um relato novo chega e se liga.
// Interação: passar o mouse destaca um relato/ligação e pede os detalhes (onInfo); clicar fixa;
// arrastar move a bolinha (as conexões acompanham). No toque, só tap (não trava a rolagem).
// Sem WebGL; para quando sai da tela, com a aba oculta, no botão de pausa e com reduced-motion.

const TEMAS = {
  escuro: {
    aresta: 'rgba(111, 134, 255, 0.26)',
    arestaForte: 'rgba(140, 158, 255, 0.85)',
    arestaFoco: '#c9d3ff',
    relato: 'rgba(201, 209, 221, 0.78)',
    relatoForte: '#ffffff',
    isolado: 'rgba(133, 145, 166, 0.45)',
    hub: '#2a45e0',
    hubBorda: '#6f86ff',
    risco: '#e5675f',
    pulso: 'rgba(255, 255, 255, 0.92)',
    rotulo: 'rgba(201, 209, 221, 0.92)',
    pilula: 'rgba(12, 20, 36, 0.85)',
    pilulaBorda: 'rgba(111, 134, 255, 0.45)',
  },
  // DESIGN.md: tinta sobre névoa, cobalto só nas ligações e nos hubs
  claro: {
    aresta: 'rgba(42, 69, 224, 0.22)',
    arestaForte: 'rgba(42, 69, 224, 0.62)',
    arestaFoco: '#2a45e0',
    relato: 'rgba(12, 20, 36, 0.5)',
    relatoForte: '#0c1424',
    isolado: 'rgba(74, 85, 104, 0.32)',
    hub: '#2a45e0',
    hubBorda: '#2239c4',
    risco: '#b8322b',
    pulso: 'rgba(42, 69, 224, 0.85)',
    rotulo: '#0c1424',
    pilula: '#ffffff',
    pilulaBorda: '#d5dde6',
  },
}


const T_INICIO = 0.9 // s até o primeiro grupo começar a se ligar
const T_ENTRE_GRUPOS = 0.65
const T_LIGAR = 1.5
const T_DESTAQUE = 3.4
const T_NOVO = 7.5
const RAIO_TOQUE_NO = 14
const RAIO_TOQUE_ARESTA = 6

const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3)
const lerp = (a, b, t) => a + (b - a) * t

function aleatorio(semente) {
  let s = semente >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function distSegmento(px, py, ax, ay, bx, by) {
  const dx = bx - ax
  const dy = by - ay
  const L = dx * dx + dy * dy || 1
  const k = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L))
  return Math.hypot(px - (ax + k * dx), py - (ay + k * dy))
}

export function criarGrafoHero(canvas, { onInfo, reduzido = false, tema = 'escuro', regiaoCheia = false, regiao: modoRegiao = '', limites = null } = {}) {
  const COR = TEMAS[tema] || TEMAS.escuro
  const ctx = canvas.getContext('2d')
  const rnd = aleatorio(1407)
  let largura = 0
  let altura = 0
  let dpr = 1
  let nos = []
  let arestas = []
  let grupos = []
  let hubsPorGrupo = new Map()
  let rotuloGrupo = new Map()
  let tFormado = 0

  let t = 0
  let ultimo = 0
  let raf = 0
  let visivel = true
  let pausado = false
  let abaVisivel = !document.hidden
  let destaque = -1
  let novo = null
  let proximoNovo = 0

  // interação
  let foco = null // { tipo: 'no' | 'aresta', alvo }
  let fixo = false // foco fixado por clique
  let arraste = null // { no, dx, dy, moveu, pointerId }

  const animando = () => !reduzido && visivel && !pausado && abaVisivel && nos.length > 0

  function regiao() {
    if (modoRegiao === 'centro') {
      // hero no estilo do triângulo: o grafo é o objeto central, entre o título e a coluna da direita
      if (largura >= 1024) {
        // entre as duas colunas de texto, com folga: o grafo nunca passa por cima do título
        const l = limites?.()
        const folga = Math.max(40, largura * 0.03)
        const x0 = l ? l.esq + folga : largura * 0.36
        const x1 = l ? l.dir - folga : largura * 0.68
        return { x0, x1: Math.max(x1, x0 + 200), y0: altura * 0.2, y1: altura * 0.74, alfa: 1 }
      }
      return false
        ? null
        : { x0: largura * 0.06, x1: largura * 0.94, y0: altura * 0.46, y1: altura * 0.66, alfa: 1 }
    }
    if (regiaoCheia) {
      const m = Math.min(largura, altura) * 0.08
      return { x0: m, x1: largura - m, y0: m + 16, y1: altura - m, alfa: 1 }
    }
    const largo = largura >= 900
    return largo
      ? { x0: largura * 0.54, x1: largura * 0.97, y0: altura * 0.16, y1: altura * 0.82, alfa: 1 }
      : { x0: largura * 0.06, x1: largura * 0.94, y0: altura * 0.64, y1: altura * 0.84, alfa: 0.55 }
  }

  const solto = (n) => !n.hub && !n.grupo_id && !n.grau

  function posicionar() {
    if (!nos.length) return
    const ligados = nos.filter((n) => !solto(n))
    const base = ligados.length ? ligados : nos
    const xs = base.map((n) => n.x)
    const ys = base.map((n) => n.y)
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const r = regiao()
    const escala = Math.min((r.x1 - r.x0) / (maxX - minX || 1), (r.y1 - r.y0) / (maxY - minY || 1))
    const offX = r.x0 + ((r.x1 - r.x0) - (maxX - minX) * escala) / 2
    const offY = r.y0 + ((r.y1 - r.y0) - (maxY - minY) * escala) / 2
    const espalhar = Math.min(largura, altura) * 0.16
    nos.forEach((n) => {
      if (solto(n) && n.fx == null) return
      if (n.fx != null) {
        // posição escolhida pelo usuário, guardada relativa à tela (sobrevive a resize)
        n.tx = n.fx * largura
        n.ty = n.fy * altura
      } else {
        n.tx = offX + (n.x - minX) * escala
        n.ty = offY + (n.y - minY) * escala
      }
      n.sx = n.tx + (n.jx - 0.5) * espalhar * 2
      n.sy = n.ty + (n.jy - 0.5) * espalhar * 2
    })
    espalharSoltos(r)
  }

  // casos sem quadrilha: posições soltas (determinísticas) nos vãos entre as quadrilhas
  function espalharSoltos(r) {
    const fixos = nos.filter((n) => !solto(n) || n.fx != null)
    const sorteio = aleatorio(2203)
    const folga = Math.max(28, Math.min(largura, altura) * 0.06)
    nos.filter((n) => solto(n) && n.fx == null).forEach((n) => {
      let melhor = null
      let dMelhor = -1
      for (let k = 0; k < 40; k++) {
        const x = r.x0 + sorteio() * (r.x1 - r.x0)
        const y = r.y0 + sorteio() * (r.y1 - r.y0)
        const d = Math.min(...fixos.map((f) => Math.hypot(f.tx - x, f.ty - y)))
        if (d > dMelhor) {
          dMelhor = d
          melhor = [x, y]
        }
        if (d > folga * 1.6) break
      }
      ;[n.tx, n.ty] = melhor
      n.sx = n.tx + (n.jx - 0.5) * 30
      n.sy = n.ty + (n.jy - 0.5) * 30
      fixos.push(n)
    })
  }

  function redimensionar() {
    const caixa = canvas.getBoundingClientRect()
    largura = caixa.width
    altura = caixa.height
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(largura * dpr)
    canvas.height = Math.round(altura * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    posicionar()
    desenhar()
  }

  function definirDados(data) {
    const porId = new Map()
    nos = (data.nos || []).map((n) => {
      const no = { ...n, hub: n.tipo !== 'relato', jx: rnd(), jy: rnd(), entra: rnd() * 0.7 }
      porId.set(n.id, no)
      return no
    })
    grupos = (data.grupos || []).map((g) => g.id)
    rotuloGrupo = new Map((data.grupos || []).map((g) => [g.id, g]))
    arestas = (data.arestas || [])
      .map((a) => ({ ...a, a: porId.get(a.origem), b: porId.get(a.destino), fase: rnd() }))
      .filter((a) => a.a && a.b)

    // grupo de cada hub/relato: o do nó ou, se faltar, o de quem se liga a ele
    arestas.forEach((a) => {
      if (!a.b.grupo_id && a.a.grupo_id) a.b.grupo_id = a.a.grupo_id
      if (!a.a.grupo_id && a.b.grupo_id) a.a.grupo_id = a.b.grupo_id
    })
    nos.forEach((n) => {
      n.grau = arestas.filter((a) => a.a === n || a.b === n).length
    })
    hubsPorGrupo = new Map()
    nos.filter((n) => n.hub && n.grupo_id).forEach((n) => {
      if (!hubsPorGrupo.has(n.grupo_id)) hubsPorGrupo.set(n.grupo_id, [])
      hubsPorGrupo.get(n.grupo_id).push(n)
    })
    const ordem = (g) => Math.max(0, grupos.indexOf(g))
    nos.forEach((n) => {
      n.inicioLigar = n.grupo_id ? T_INICIO + ordem(n.grupo_id) * T_ENTRE_GRUPOS : T_INICIO
    })
    tFormado = T_INICIO + Math.max(0, grupos.length - 1) * T_ENTRE_GRUPOS + T_LIGAR
    proximoNovo = tFormado + 2.2
    t = reduzido ? tFormado + 1 : 0
    destaque = 0
    posicionar()
    if (reduzido) desenhar()
    else iniciar()
  }

  function posNo(n) {
    if (n.hub || n.solto) return [n.tx, n.ty]
    const p = ease((t - n.inicioLigar) / T_LIGAR)
    return [lerp(n.sx, n.tx, p), lerp(n.sy, n.ty, p)]
  }

  function alfaNo(n) {
    if (n.solto) return 1
    if (n.hub) return ease((t - n.inicioLigar) / 0.5)
    return ease((t - n.entra) / 0.6)
  }

  function criarNovo() {
    const g = grupos[destaque]
    const hubs = hubsPorGrupo.get(g)
    if (!hubs || !hubs.length) return
    const hub = hubs[0]
    const r = regiao()
    const ang = rnd() * Math.PI * 2
    const raio = Math.max(r.x1 - r.x0, r.y1 - r.y0) * 0.6
    novo = {
      hub,
      x0: hub.tx + Math.cos(ang) * raio,
      y0: hub.ty + Math.sin(ang) * raio,
      x1: hub.tx + Math.cos(ang) * 46,
      y1: hub.ty + Math.sin(ang) * 46,
      t0: t,
    }
  }

  // ---------- foco e vizinhança ----------
  function grupoEmFoco() {
    if (!foco) return grupos[destaque]
    if (foco.tipo === 'no') return foco.alvo.grupo_id || null
    return foco.alvo.a.grupo_id || foco.alvo.b.grupo_id || null
  }

  function arestaLigadaAoFoco(a) {
    if (!foco) return false
    if (foco.tipo === 'aresta') return foco.alvo === a
    return a.a === foco.alvo || a.b === foco.alvo
  }

  function noLigadoAoFoco(n) {
    if (!foco) return false
    if (foco.tipo === 'aresta') return foco.alvo.a === n || foco.alvo.b === n
    if (foco.alvo === n) return true
    return arestas.some((a) => (a.a === foco.alvo && a.b === n) || (a.b === foco.alvo && a.a === n))
  }

  function desenhar() {
    ctx.clearRect(0, 0, largura, altura)
    if (!nos.length) return
    const r = regiao()
    const alfaBase = foco ? Math.max(r.alfa, 0.9) : r.alfa
    ctx.globalAlpha = alfaBase
    const gDest = grupoEmFoco()

    // arestas
    arestas.forEach((a) => {
      const inicio = a.a.solto || a.b.solto ? -99 : a.a.inicioLigar ?? T_INICIO
      const p = ease((t - inicio - 0.15) / (T_LIGAR - 0.15))
      if (p <= 0) return
      const [ax, ay] = posNo(a.a)
      const [bx, by] = posNo(a.b)
      const noFoco = arestaLigadaAoFoco(a)
      const forte = noFoco || (gDest && a.a.grupo_id === gDest)
      ctx.beginPath()
      ctx.setLineDash(a.tipo === 'traco' ? [3, 4] : [])
      ctx.strokeStyle = noFoco ? COR.arestaFoco : forte ? COR.arestaForte : COR.aresta
      ctx.lineWidth = noFoco ? 2 : forte ? 1.3 : 1
      ctx.globalAlpha = foco && !forte ? alfaBase * 0.45 : alfaBase
      ctx.moveTo(ax, ay)
      ctx.lineTo(lerp(ax, bx, p), lerp(ay, by, p))
      ctx.stroke()

      // pulso correndo do relato até o hub
      if (t > tFormado && !reduzido) {
        const periodo = forte ? 1.8 : 3.2
        const f = ((t / periodo + a.fase) % 1 + 1) % 1
        ctx.beginPath()
        ctx.fillStyle = COR.pulso
        ctx.globalAlpha = alfaBase * (forte ? 0.95 : 0.45) * Math.sin(f * Math.PI)
        ctx.arc(lerp(ax, bx, f), lerp(ay, by, f), forte ? 1.8 : 1.3, 0, Math.PI * 2)
        ctx.fill()
      }
    })
    ctx.setLineDash([])

    // nós
    nos.forEach((n) => {
      const alfa = alfaNo(n)
      if (alfa <= 0) return
      const [x, y] = posNo(n)
      const ehFoco = foco?.tipo === 'no' && foco.alvo === n
      const vizinho = noLigadoAoFoco(n)
      const forte = vizinho || (gDest && n.grupo_id === gDest)
      ctx.globalAlpha = alfaBase * alfa * (foco && !forte ? 0.5 : 1)

      if (ehFoco) {
        ctx.beginPath()
        ctx.strokeStyle = COR.relatoForte
        ctx.lineWidth = 1.5
        ctx.arc(x, y, n.hub ? 12 : 9, 0, Math.PI * 2)
        ctx.stroke()
      }
      if (n.hub) {
        if (forte && !reduzido) {
          const onda = (t % 2.4) / 2.4
          ctx.beginPath()
          ctx.strokeStyle = COR.hubBorda
          const a0 = ctx.globalAlpha
          ctx.globalAlpha = a0 * (1 - onda) * 0.7
          ctx.lineWidth = 1
          ctx.arc(x, y, 7 + onda * 16, 0, Math.PI * 2)
          ctx.stroke()
          ctx.globalAlpha = a0
        }
        ctx.beginPath()
        ctx.fillStyle = COR.hub
        ctx.strokeStyle = n.status === 'laranja_provavel' ? COR.risco : COR.hubBorda
        ctx.lineWidth = 1.5
        ctx.arc(x, y, ehFoco ? 7.5 : forte ? 6.5 : 5.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      } else {
        ctx.beginPath()
        ctx.fillStyle = ehFoco || vizinho ? COR.relatoForte : !n.grupo_id ? COR.isolado : forte ? COR.relatoForte : COR.relato
        ctx.arc(x, y, ehFoco ? 5 : !n.grupo_id ? 2.8 : forte ? 3.8 : 3.2, 0, Math.PI * 2)
        ctx.fill()
      }
    })

    // rótulo do grupo em destaque/foco, acima do cluster
    if (gDest && t > tFormado) {
      const hub = (hubsPorGrupo.get(gDest) || [])[0]
      const g = rotuloGrupo.get(gDest)
      if (hub && g) {
        ctx.globalAlpha = alfaBase * 0.95
        ctx.font = '500 11px "Geist Mono", ui-monospace, monospace'
        const texto = `${g.id} · ${g.n_relatos} relatos`
        const lt = ctx.measureText(texto).width
        const membros = nos.filter((n) => n.grupo_id === gDest)
        const topo = Math.min(...membros.map((n) => posNo(n)[1]))
        const xC = membros.reduce((s, n) => s + posNo(n)[0], 0) / membros.length
        const xT = Math.min(Math.max(xC - lt / 2, 8), largura - lt - 8)
        const yT = Math.max(topo - 26, 12)
        ctx.fillStyle = COR.pilula
        ctx.strokeStyle = COR.pilulaBorda
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.roundRect(xT - 8, yT - 13, lt + 16, 20, 6)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = COR.rotulo
        ctx.fillText(texto, xT, yT + 1)
      }
    }

    // relato novo chegando e se ligando
    if (novo) {
      const dt = t - novo.t0
      const p = ease(dt / 1.4)
      const x = lerp(novo.x0, novo.x1, p)
      const y = lerp(novo.y0, novo.y1, p)
      const some = dt > 3.2 ? 1 - ease((dt - 3.2) / 0.8) : 1
      const [hx, hy] = posNo(novo.hub)
      ctx.globalAlpha = r.alfa * some
      if (dt > 1.4) {
        const pl = ease((dt - 1.4) / 0.5)
        ctx.beginPath()
        ctx.strokeStyle = COR.arestaForte
        ctx.lineWidth = 1.4
        ctx.moveTo(x, y)
        ctx.lineTo(lerp(x, hx, pl), lerp(y, hy, pl))
        ctx.stroke()
        if (dt < 2.6) {
          const onda = ease((dt - 1.9) / 0.7)
          if (onda > 0) {
            ctx.beginPath()
            ctx.strokeStyle = COR.relatoForte
            ctx.globalAlpha = r.alfa * (1 - onda)
            ctx.arc(hx, hy, 6 + onda * 26, 0, Math.PI * 2)
            ctx.stroke()
            ctx.globalAlpha = r.alfa * some
          }
        }
      }
      ctx.beginPath()
      ctx.fillStyle = COR.relatoForte
      ctx.arc(x, y, 4.2, 0, Math.PI * 2)
      ctx.fill()
      ctx.font = '500 10px "Geist Mono", ui-monospace, monospace'
      ctx.fillStyle = COR.rotulo
      ctx.fillText('relato novo', x + 8, y - 8)
      if (dt > 4) novo = null
    }
    ctx.globalAlpha = 1
  }

  function quadro(agora) {
    raf = 0
    if (!animando()) return
    const dt = Math.min(0.05, (agora - ultimo) / 1000 || 0)
    ultimo = agora
    const antes = t
    t += dt
    // o destaque automático só gira quando ninguém está olhando para um ponto
    if (!foco && t > tFormado && Math.floor((t - tFormado) / T_DESTAQUE) !== Math.floor((antes - tFormado) / T_DESTAQUE)) {
      destaque = (destaque + 1) % Math.max(1, grupos.length)
    }
    if (t >= proximoNovo) {
      if (!foco) criarNovo()
      proximoNovo = t + T_NOVO
    }
    desenhar()
    raf = requestAnimationFrame(quadro)
  }

  function iniciar() {
    if (raf || !animando()) return
    ultimo = performance.now()
    raf = requestAnimationFrame(quadro)
  }

  function parar() {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
  }

  // redesenha na hora quando o loop não está rodando (pausa, reduced-motion)
  const atualizar = () => {
    if (!raf) desenhar()
  }

  // ---------- interação ----------
  function pontoLocal(e) {
    const caixa = canvas.getBoundingClientRect()
    return [e.clientX - caixa.left, e.clientY - caixa.top]
  }

  function acharAlvo(x, y) {
    let melhor = null
    let dMelhor = RAIO_TOQUE_NO
    nos.forEach((n) => {
      if (alfaNo(n) < 0.5) return
      const [nx, ny] = posNo(n)
      const d = Math.hypot(nx - x, ny - y)
      if (d < dMelhor) {
        dMelhor = d
        melhor = { tipo: 'no', alvo: n }
      }
    })
    if (melhor) return melhor
    let dAresta = RAIO_TOQUE_ARESTA
    arestas.forEach((a) => {
      const [ax, ay] = posNo(a.a)
      const [bx, by] = posNo(a.b)
      const d = distSegmento(x, y, ax, ay, bx, by)
      if (d < dAresta) {
        dAresta = d
        melhor = { tipo: 'aresta', alvo: a }
      }
    })
    return melhor
  }

  function emitir(x, y) {
    if (!onInfo) return
    if (!foco) return onInfo(null)
    onInfo({ ...foco, x, y, fixo, grupo: rotuloGrupo.get(grupoEmFoco()) || null })
  }

  function definirFoco(novoFoco, x, y) {
    const mudou = novoFoco?.alvo !== foco?.alvo
    foco = novoFoco
    if (mudou || fixo) emitir(x, y)
    atualizar()
  }

  function onMove(e) {
    const [x, y] = pontoLocal(e)
    if (arraste && arraste.pointerId === e.pointerId) {
      const n = arraste.no
      const nx = Math.max(6, Math.min(largura - 6, x - arraste.dx))
      const ny = Math.max(6, Math.min(altura - 6, y - arraste.dy))
      if (Math.hypot(nx - n.tx, ny - n.ty) > 1) arraste.moveu = true
      n.tx = nx
      n.ty = ny
      n.fx = nx / largura
      n.fy = ny / altura
      n.solto = true
      emitir(nx, ny)
      atualizar()
      return
    }
    if (e.pointerType === 'touch' || fixo) return
    const alvo = acharAlvo(x, y)
    canvas.style.cursor = alvo ? (alvo.tipo === 'no' ? 'grab' : 'pointer') : ''
    if (alvo?.alvo !== foco?.alvo) definirFoco(alvo, x, y)
  }

  function onDown(e) {
    const [x, y] = pontoLocal(e)
    const alvo = acharAlvo(x, y)
    if (!alvo) {
      if (fixo) {
        fixo = false
        definirFoco(null, x, y)
      }
      return
    }
    // toque: só mostra os detalhes (arrastar travaria a rolagem da página)
    if (e.pointerType === 'touch') {
      fixo = true
      definirFoco(alvo, x, y)
      emitir(x, y)
      return
    }
    if (alvo.tipo === 'no') {
      const [nx, ny] = posNo(alvo.alvo)
      const jaFixo = fixo && foco?.alvo === alvo.alvo
      arraste = { no: alvo.alvo, dx: x - nx, dy: y - ny, moveu: false, pointerId: e.pointerId, jaFixo }
      canvas.setPointerCapture(e.pointerId)
      canvas.style.cursor = 'grabbing'
      e.preventDefault()
    }
    foco = alvo
  }

  function onUp(e) {
    const [x, y] = pontoLocal(e)
    if (arraste && arraste.pointerId === e.pointerId) {
      const clique = !arraste.moveu
      const estavaFixo = arraste.jaFixo
      canvas.releasePointerCapture?.(e.pointerId)
      canvas.style.cursor = 'grab'
      arraste = null
      if (clique) fixo = !estavaFixo
      emitir(x, y)
      atualizar()
      return
    }
    if (e.pointerType !== 'touch' && foco?.tipo === 'aresta') {
      fixo = true
      emitir(x, y)
    }
  }

  function onLeave() {
    if (arraste || fixo) return
    canvas.style.cursor = ''
    definirFoco(null, 0, 0)
  }

  function onKey(e) {
    if (e.key === 'Escape' && foco) {
      fixo = false
      definirFoco(null, 0, 0)
    }
  }

  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onUp)
  canvas.addEventListener('pointerleave', onLeave)
  document.addEventListener('keydown', onKey)

  // só em dev: posições na tela, para testes de interação no navegador
  if (import.meta.env.DEV) canvas._nos = () => nos.map((n) => ({ id: n.id, tipo: n.tipo, x: posNo(n)[0], y: posNo(n)[1] }))

  const ro = new ResizeObserver(redimensionar)
  ro.observe(canvas)
  const io = new IntersectionObserver(([e]) => {
    visivel = e.isIntersecting
    visivel ? iniciar() : parar()
  })
  io.observe(canvas)
  const onAba = () => {
    abaVisivel = !document.hidden
    abaVisivel ? iniciar() : parar()
  }
  document.addEventListener('visibilitychange', onAba)

  return {
    definirDados,
    fecharInfo() {
      fixo = false
      definirFoco(null, 0, 0)
    },
    alternarPausa() {
      pausado = !pausado
      pausado ? parar() : iniciar()
      return pausado
    },
    destruir() {
      parar()
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', onAba)
      document.removeEventListener('keydown', onKey)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      canvas.removeEventListener('pointerleave', onLeave)
    },
  }
}
