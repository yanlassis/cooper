// Herói "O Cooper vê / a quadrilha.": o palco fica preso enquanto o herói rola (270vh) e a
// coluna de quadros avança um relato por vez; o contador acompanha. Mesmo comportamento do
// protótipo em cooperteste/landing (DESIGN.md, "Rolo de relatos").
const TEXTOS = [
  ['1 relato lido', 'um banco, um golpe'],
  ['2 relatos lidos', 'dois bancos, o mesmo "Rafael"'],
  ['3 relatos lidos', 'três bancos, o mesmo protocolo'],
  ['3 relatos lidos', 'uma quadrilha'],
]

export function montarRolo(root) {
  const heroi = root.querySelector('.lp-heroi')
  const palco = root.querySelector('.lp-heroi__palco')
  const trilho = root.querySelector('#lp-trilho')
  const cn = root.querySelector('#lp-cont-n')
  const ct = root.querySelector('#lp-cont-t')
  if (!heroi || !trilho) return { destruir() {} }
  const quadros = trilho.children
  let atual = -1
  let pedido = false

  function medir() {
    pedido = false
    const q = quadros[0].getBoundingClientRect().height
    const gap = parseFloat(getComputedStyle(trilho).rowGap) || 24
    const palcoH = palco.getBoundingClientRect().height
    const movel = window.innerWidth <= 760
    const r = heroi.getBoundingClientRect()
    const prog = Math.min(1, Math.max(0, -r.top / (r.height - palcoH || 1)))
    const i = Math.min(quadros.length - 1, Math.floor(prog * quadros.length))
    const base = movel ? 0 : palcoH / 2 - q / 2
    trilho.style.setProperty('--y', `${base - i * (q + gap)}px`)
    if (i !== atual) {
      atual = i
      cn.textContent = TEXTOS[i][0]
      ct.textContent = TEXTOS[i][1]
    }
  }

  const agendar = () => {
    if (!pedido) {
      pedido = true
      requestAnimationFrame(medir)
    }
  }
  window.addEventListener('scroll', agendar, { passive: true })
  window.addEventListener('resize', agendar)
  medir()

  return {
    destruir() {
      window.removeEventListener('scroll', agendar)
      window.removeEventListener('resize', agendar)
    },
  }
}
