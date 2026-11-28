// Grafo do hero: os nós e arestas reais de GET /grupos (x, y vêm do backend) desenhados em canvas 2D.
// Relatos começam soltos, as arestas acendem grupo a grupo até fechar as quadrilhas; depois pulsos
// correm pelas ligações, o grupo em destaque gira e, de tempos em tempos, um relato novo chega e se liga.
// Sem WebGL; para quando sai da tela, com a aba oculta, no botão de pausa e com reduced-motion.

const COR = {
  aresta: 'rgba(111, 134, 255, 0.26)',
  arestaForte: 'rgba(140, 158, 255, 0.85)',
  relato: 'rgba(201, 209, 221, 0.78)',
  relatoForte: '#ffffff',
  isolado: 'rgba(133, 145, 166, 0.32)',
  hub: '#2a45e0',
  hubBorda: '#6f86ff',
  risco: '#e5675f',
  pulso: 'rgba(255, 255, 255, 0.92)',
  rotulo: 'rgba(201, 209, 221, 0.92)',
}

const T_INICIO = 0.9 // s até o primeiro grupo começar a se ligar
const T_ENTRE_GRUPOS = 0.65
const T_LIGAR = 1.5
const T_DESTAQUE = 3.4
const T_NOVO = 7.5

const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3)
const lerp = (a, b, t) => a + (b - a) * t

function aleatorio(semente) {
  let s = semente >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

export function criarGrafoHero(canvas, { onDestaque, reduzido = false } = {}) {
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

  const rodando = () => !reduzido && visivel && !pausado && abaVisivel && nos.length > 0

  function regiao() {
    const largo = largura >= 900
    return largo
      ? { x0: largura * 0.54, x1: largura * 0.97, y0: altura * 0.16, y1: altura * 0.82, alfa: 1 }
      : { x0: largura * 0.06, x1: largura * 0.94, y0: altura * 0.64, y1: altura * 0.84, alfa: 0.55 }
  }

  function posicionar() {
    if (!nos.length) return
    const xs = nos.map((n) => n.x)
    const ys = nos.map((n) => n.y)
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const r = regiao()
    const escala = Math.min((r.x1 - r.x0) / (maxX - minX || 1), (r.y1 - r.y0) / (maxY - minY || 1))
    const offX = r.x0 + ((r.x1 - r.x0) - (maxX - minX) * escala) / 2
    const offY = r.y0 + ((r.y1 - r.y0) - (maxY - minY) * escala) / 2
    const espalhar = Math.min(largura, altura) * 0.16
    nos.forEach((n) => {
      n.tx = offX + (n.x - minX) * escala
      n.ty = offY + (n.y - minY) * escala
      n.sx = n.tx + (n.jx - 0.5) * espalhar * 2
      n.sy = n.ty + (n.jy - 0.5) * espalhar * 2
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
    posicionar()
    if (reduzido) {
      trocarDestaque(0)
      desenhar()
    } else {
      iniciar()
    }
  }

  function trocarDestaque(i) {
    if (!grupos.length) return
    destaque = ((i % grupos.length) + grupos.length) % grupos.length
    const g = rotuloGrupo.get(grupos[destaque])
    if (g && onDestaque) onDestaque(g)
  }

  function posNo(n) {
    if (n.hub) return [n.tx, n.ty]
    const p = ease((t - n.inicioLigar) / T_LIGAR)
    return [lerp(n.sx, n.tx, p), lerp(n.sy, n.ty, p)]
  }

  function alfaNo(n) {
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

  function desenhar() {
    ctx.clearRect(0, 0, largura, altura)
    if (!nos.length) return
    const r = regiao()
    ctx.globalAlpha = r.alfa
    const gDest = grupos[destaque]

    // arestas
    arestas.forEach((a) => {
      const inicio = a.a.inicioLigar ?? T_INICIO
      const p = ease((t - inicio - 0.15) / (T_LIGAR - 0.15))
      if (p <= 0) return
      const [ax, ay] = posNo(a.a)
      const [bx, by] = posNo(a.b)
      const forte = gDest && a.a.grupo_id === gDest
      ctx.beginPath()
      ctx.setLineDash(a.tipo === 'traco' ? [3, 4] : [])
      ctx.strokeStyle = forte ? COR.arestaForte : COR.aresta
      ctx.lineWidth = forte ? 1.3 : 1
      ctx.moveTo(ax, ay)
      ctx.lineTo(lerp(ax, bx, p), lerp(ay, by, p))
      ctx.stroke()

      // pulso correndo do relato até o hub
      if (t > tFormado && !reduzido) {
        const periodo = forte ? 1.8 : 3.2
        const f = ((t / periodo + a.fase) % 1 + 1) % 1
        ctx.beginPath()
        ctx.fillStyle = COR.pulso
        ctx.globalAlpha = r.alfa * (forte ? 0.95 : 0.45) * Math.sin(f * Math.PI)
        ctx.arc(lerp(ax, bx, f), lerp(ay, by, f), forte ? 1.8 : 1.3, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalAlpha = r.alfa
      }
    })
    ctx.setLineDash([])

    // nós
    nos.forEach((n) => {
      const alfa = alfaNo(n)
      if (alfa <= 0) return
      const [x, y] = posNo(n)
      const forte = gDest && n.grupo_id === gDest
      ctx.globalAlpha = r.alfa * alfa
      if (n.hub) {
        if (forte) {
          const onda = (t % 2.4) / 2.4
          ctx.beginPath()
          ctx.strokeStyle = COR.hubBorda
          ctx.globalAlpha = r.alfa * alfa * (1 - onda) * 0.7
          ctx.lineWidth = 1
          ctx.arc(x, y, 7 + onda * 16, 0, Math.PI * 2)
          ctx.stroke()
          ctx.globalAlpha = r.alfa * alfa
        }
        ctx.beginPath()
        ctx.fillStyle = COR.hub
        ctx.strokeStyle = n.status === 'laranja_provavel' ? COR.risco : COR.hubBorda
        ctx.lineWidth = 1.5
        ctx.arc(x, y, forte ? 6.5 : 5.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      } else {
        ctx.beginPath()
        ctx.fillStyle = !n.grupo_id ? COR.isolado : forte ? COR.relatoForte : COR.relato
        ctx.arc(x, y, !n.grupo_id ? 2.6 : forte ? 3.8 : 3.2, 0, Math.PI * 2)
        ctx.fill()
      }
    })

    // rótulo do grupo em destaque, ao lado do hub
    if (gDest && t > tFormado) {
      const hub = (hubsPorGrupo.get(gDest) || [])[0]
      const g = rotuloGrupo.get(gDest)
      if (hub && g) {
        ctx.globalAlpha = r.alfa * 0.95
        ctx.font = '500 11px "Geist Mono", ui-monospace, monospace'
        ctx.fillStyle = COR.rotulo
        const texto = `${g.id} · ${g.n_relatos} relatos`
        const lt = ctx.measureText(texto).width
        // acima do cluster: o hub mais alto do grupo
        const topo = Math.min(...nos.filter((n) => n.grupo_id === gDest).map((n) => n.ty))
        const xT = Math.min(Math.max(hub.tx - lt / 2, 8), largura - lt - 8)
        const yT = Math.max(topo - 26, 12)
        ctx.fillStyle = 'rgba(12, 20, 36, 0.85)'
        ctx.strokeStyle = 'rgba(111, 134, 255, 0.45)'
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
      ctx.globalAlpha = r.alfa * some
      if (dt > 1.4) {
        const pl = ease((dt - 1.4) / 0.5)
        ctx.beginPath()
        ctx.strokeStyle = COR.arestaForte
        ctx.lineWidth = 1.4
        ctx.moveTo(x, y)
        ctx.lineTo(lerp(x, novo.hub.tx, pl), lerp(y, novo.hub.ty, pl))
        ctx.stroke()
        if (dt < 2.6) {
          const onda = ease((dt - 1.9) / 0.7)
          if (onda > 0) {
            ctx.beginPath()
            ctx.strokeStyle = COR.relatoForte
            ctx.globalAlpha = r.alfa * (1 - onda)
            ctx.arc(novo.hub.tx, novo.hub.ty, 6 + onda * 26, 0, Math.PI * 2)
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
      ctx.fillText('R-NOVO', x + 8, y - 8)
      if (dt > 4) novo = null
    }
    ctx.globalAlpha = 1
  }

  function quadro(agora) {
    raf = 0
    if (!rodando()) return
    const dt = Math.min(0.05, (agora - ultimo) / 1000 || 0)
    ultimo = agora
    const antes = t
    t += dt
    if (t >= tFormado && antes < tFormado) trocarDestaque(0)
    if (t > tFormado && Math.floor((t - tFormado) / T_DESTAQUE) !== Math.floor((antes - tFormado) / T_DESTAQUE)) {
      trocarDestaque(destaque + 1)
    }
    if (t >= proximoNovo) {
      criarNovo()
      proximoNovo = t + T_NOVO
    }
    desenhar()
    raf = requestAnimationFrame(quadro)
  }

  function iniciar() {
    if (raf || !rodando()) return
    ultimo = performance.now()
    raf = requestAnimationFrame(quadro)
  }

  function parar() {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
  }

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
    },
  }
}
