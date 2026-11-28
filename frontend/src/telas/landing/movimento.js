// Movimento da landing (GSAP + ScrollTrigger). Tudo dentro de gsap.matchMedia():
// com prefers-reduced-motion nada anima e todo conteúdo já aparece no estado final.
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { escapeHtml } from '../../escapeHtml.js'

gsap.registerPlugin(ScrollTrigger)

const ANIMAR = '(prefers-reduced-motion: no-preference)'
const LARGO = '(min-width: 1024px) and (min-height: 640px)'

// --- passos do "Como funciona": cada tela tem sua pequena animação ao entrar ---
function animarTela(tela) {
  const i = Number(tela.dataset.tela)
  const tl = gsap.timeline()
  if (i === 0) {
    const pistas = tela.querySelectorAll('.lp-pista')
    const campos = tela.querySelectorAll('.lp-campo')
    gsap.set([pistas, campos], { clearProps: 'all' })
    pistas.forEach((p) => p.classList.remove('is-on'))
    campos.forEach((c) => c.classList.remove('is-on'))
    pistas.forEach((p, k) => {
      tl.call(() => p.classList.add('is-on'), null, 0.25 + k * 0.32)
      const campo = tela.querySelector(`.lp-campo[data-i="${p.dataset.i}"]`)
      if (campo) tl.call(() => campo.classList.add('is-on'), null, 0.4 + k * 0.32)
    })
  } else if (i === 1) {
    const fios = tela.querySelectorAll('.lp-fio')
    fios.forEach((f) => {
      const L = f.getTotalLength()
      gsap.set(f, { strokeDasharray: f.classList.contains('lp-fio--traco') ? '4 5' : L, strokeDashoffset: L })
    })
    tl.from(tela.querySelectorAll('.lp-no'), { scale: 0.4, opacity: 0, transformOrigin: 'center', stagger: 0.08, duration: 0.5, ease: 'back.out(2)' }, 0)
      .to([...fios].filter((f) => !f.classList.contains('lp-fio--novo') && !f.classList.contains('lp-fio--traco')), { strokeDashoffset: 0, duration: 0.6, stagger: 0.1, ease: 'power2.out' }, 0.3)
      .to(tela.querySelector('.lp-fio--novo'), { strokeDashoffset: 0, duration: 0.7, ease: 'power2.inOut' }, 1.0)
      .to(tela.querySelector('.lp-fio--traco'), { strokeDashoffset: 0, duration: 0.9, ease: 'power2.inOut' }, 1.3)
      .from(tela.querySelector('.lp-ligar__res'), { y: 12, opacity: 0, duration: 0.5, ease: 'power3.out' }, 1.7)
      .from(tela.querySelectorAll('.lp-conf i'), { scaleX: 0, transformOrigin: 'left', stagger: 0.12, duration: 0.3 }, 1.9)
  } else {
    tl.from(tela.querySelectorAll('.lp-dossie h4, .lp-dossie__nums > div'), { y: 14, opacity: 0, stagger: 0.08, duration: 0.5, ease: 'power3.out' })
      .from(tela.querySelectorAll('.lp-dossie__passos li'), { x: -12, opacity: 0, stagger: 0.14, duration: 0.45, ease: 'power3.out' }, 0.45)
  }
  return tl
}

export function montarMovimento(root) {
  const mm = gsap.matchMedia()
  const passos = [...root.querySelectorAll('.lp-passo')]
  const telas = [...root.querySelectorAll('.lp-tela')]
  let passoAtual = -1
  let tlTela = null
  let irParaPasso = null

  const mostrarPasso = (i) => {
    if (i === passoAtual) return
    passoAtual = i
    passos.forEach((p, k) => p.classList.toggle('is-ativo', k === i))
    telas.forEach((t, k) => t.classList.toggle('is-ativa', k === i))
    if (tlTela) tlTela.kill()
    if (window.matchMedia(ANIMAR).matches) tlTela = animarTela(telas[i])
  }

  // nav sólida depois do hero (vale com ou sem movimento)
  const nav = root.querySelector('#lp-nav')
  ScrollTrigger.create({
    trigger: root.querySelector('.lp-hero'),
    start: 'bottom top+=72',
    onEnter: () => nav.classList.add('is-solida'),
    onLeaveBack: () => nav.classList.remove('is-solida'),
  })

  mm.add({ animar: ANIMAR, largo: LARGO }, (ctx) => {
    const { animar, largo } = ctx.conditions
    root.classList.toggle('lp--estatico', !animar)
    root.classList.toggle('lp--pin', Boolean(animar && largo))
    if (!animar) {
      passoAtual = -1
      return
    }

    // entrada do hero
    gsap.from(root.querySelectorAll('.lp-hero [data-intro]'), {
      y: 28,
      opacity: 0,
      duration: 1,
      stagger: 0.09,
      ease: 'power3.out',
      delay: 0.15,
    })

    // manifesto acende palavra a palavra conforme rola
    gsap.fromTo(
      root.querySelectorAll('.lp-palavra'),
      { opacity: 0.14 },
      {
        opacity: 1,
        stagger: 0.06,
        ease: 'none',
        scrollTrigger: { trigger: '#lp-manifesto', start: 'top 78%', end: 'bottom 45%', scrub: 0.6 },
      }
    )
    gsap.from(root.querySelectorAll('#lp-fatos > div'), {
      y: 24,
      opacity: 0,
      stagger: 0.1,
      duration: 0.8,
      ease: 'power3.out',
      scrollTrigger: { trigger: '#lp-fatos', start: 'top 85%', once: true },
    })

    // como funciona: pin com 3 passos no desktop; empilhado no resto
    if (largo) {
      const st = ScrollTrigger.create({
        trigger: '#como',
        start: 'top top',
        end: '+=180%',
        pin: true,
        anticipatePin: 1,
        onUpdate: (self) => mostrarPasso(Math.min(2, Math.floor(self.progress * 3 * 0.999))),
      })
      irParaPasso = (i) => {
        const y = st.start + ((i + 0.5) / 3) * (st.end - st.start)
        window.scrollTo({ top: y, behavior: 'smooth' })
      }
      mostrarPasso(0)
    } else {
      irParaPasso = null
      telas.forEach((tela) => {
        ScrollTrigger.create({
          trigger: tela,
          start: 'top 75%',
          once: true,
          onEnter: () => animarTela(tela),
        })
      })
    }

    // cards e seções que sobem ao entrar
    gsap.utils.toArray(root.querySelectorAll('.lp-cab, .lp-result__grade > *, .lp-testar__in > *, .lp-fecho__in > *')).forEach((el, i) => {
      gsap.from(el, {
        y: 32,
        opacity: 0,
        duration: 0.9,
        ease: 'power3.out',
        delay: (i % 5) * 0.05,
        scrollTrigger: { trigger: el, start: 'top 88%', once: true },
      })
    })

    return () => {
      passoAtual = -1
      irParaPasso = null
      if (tlTela) tlTela.kill()
    }
  })

  passos.forEach((p, i) => {
    p.addEventListener('click', () => (irParaPasso ? irParaPasso(i) : mostrarPasso(i)))
  })

  return {
    aoEntrar(el, fn) {
      ScrollTrigger.create({ trigger: el, start: 'top 82%', once: true, onEnter: fn })
    },
    atualizar: () => ScrollTrigger.refresh(),
    destruir() {
      mm.revert()
      ScrollTrigger.getAll().forEach((s) => s.kill())
    },
  }
}

// Número que rola dígito a dígito (cada dígito é uma coluna 0–9 que desliza até o valor).
export function rolarNumero(el, texto) {
  if (!window.matchMedia(ANIMAR).matches) {
    el.textContent = texto
    return
  }
  el.innerHTML = [...texto]
    .map((c) =>
      /\d/.test(c)
        ? `<span class="lp-dig" data-d="${c}"><span class="lp-dig__col">${'0123456789'
            .split('')
            .map((d) => `<span>${d}</span>`)
            .join('')}</span></span>`
        : `<span>${c === ' ' ? '&nbsp;' : escapeHtml(c)}</span>`
    )
    .join('')
  el.setAttribute('aria-label', texto)
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      el.querySelectorAll('.lp-dig').forEach((d, i) => {
        const col = d.firstElementChild
        col.style.transitionDelay = `${i * 70}ms`
        col.style.transform = `translateY(-${Number(d.dataset.d) * 10}%)`
      })
    })
  )
}
