// Símbolo do Cooper: o "C" com os dois pontos cobalto (mesmo desenho de public/cooper-simbolo.svg).
// `traco` é a cor do C; os pontos ficam sempre cobalto.
export function simboloSvg({ tamanho = 26, traco = 'currentColor', pontos = '#2a45e0' } = {}) {
  return `
    <svg width="${tamanho}" height="${tamanho}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M24 9.5A10 10 0 1 0 24 22.5" stroke="${traco}" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="24.5" cy="9" r="3" fill="${pontos}"/>
      <circle cx="24.5" cy="23" r="3" fill="${pontos}"/>
    </svg>
  `
}

export function marcaHtml({ tag = 'a', attrs = 'href="/"', traco, pontos } = {}) {
  return `<${tag} class="m-marca" ${attrs}>${simboloSvg({ traco, pontos })}<span class="m-marca__nome">cooper</span></${tag}>`
}
