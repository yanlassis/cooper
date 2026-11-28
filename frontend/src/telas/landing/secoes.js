import { EXEMPLOS_AO_VIVO } from '../../dados/exemplosAoVivo.js'
import { escapeHtml } from '../../escapeHtml.js'
import { marcaHtml } from '../../marca.js'

export const TESTE_RAPIDO = [
  { id: 'V-1', label: 'Falsa central', sub: 'conta laranja nova' },
  { id: 'V-2', label: 'Loja falsa', sub: 'perfil no Instagram' },
  { id: 'V-5', label: 'Caso isolado', sub: 'mesma frase, outra quadrilha' },
]

// trechos do relato V-1 marcados no passo "Extrair" (campo, trecho literal)
const PISTAS_V1 = [
  ['atendente', 'Ricardo Menezes'],
  ['protocolo', 'SEG-771204'],
  ['telefone', '(11) 9 0533-0697'],
  ['valor', 'R$ 3.150,00'],
  ['chave Pix', 'marcos.rocha77@gmail.com'],
  ['recebedor', 'Marcos Antonio Rocha'],
  ['banco', 'Nubank'],
]

function relatoMarcado() {
  const texto = EXEMPLOS_AO_VIVO[0]?.texto || ''
  const ini = texto.indexOf('Me ligaram')
  const fim = texto.indexOf('Nubank')
  const trecho = ini >= 0 && fim > ini ? texto.slice(ini, fim + 'Nubank'.length) + '…' : texto
  let html = escapeHtml(trecho)
  PISTAS_V1.forEach(([campo, valor], i) => {
    const v = escapeHtml(valor)
    html = html.replace(v, `<mark class="lp-pista" data-i="${i}" title="${campo}">${v}</mark>`)
  })
  return html
}

const seta = '<span class="m-btn__seta" aria-hidden="true">→</span>'

export function landingHtml() {
  return `
  <div class="lp">
    <header class="lp-nav" id="lp-nav">
      <div class="lp-wrap lp-nav__in">
        ${marcaHtml({ attrs: 'href="#topo" aria-label="Cooper, início"', traco: 'currentColor', pontos: '#6f86ff' })}
        <nav class="lp-nav__links" aria-label="Seções">
          <a class="m-link" href="#como">Como funciona</a>
          <a class="m-link" href="#resultados">Resultados</a>
          <a class="m-link" href="#testar">Testar</a>
          <a class="m-link" href="/painel" target="_blank" rel="noopener">Painel ↗</a>
        </nav>
        <button type="button" class="m-btn m-btn--cheio m-btn--sm" data-ir-app="relato-novo">Testar um relato</button>
      </div>
    </header>

    <main>
      <section class="lp-hero" id="topo">
        <canvas class="lp-hero__grafo" id="lp-grafo" aria-hidden="true"></canvas>
        <div class="lp-hero__veu" aria-hidden="true"></div>
        <div class="lp-wrap lp-hero__in">
          <div class="lp-hero__texto">
            <p class="m-eyebrow lp-hero__eyebrow" data-intro>Pix · MED 2.0 · golpes em rede</p>
            <h1 class="lp-display" data-intro>
              <span class="lp-linha">Relatos soltos.</span>
              <span class="lp-linha"><em>Uma quadrilha.</em></span>
            </h1>
            <p class="lp-hero__lead" data-intro>
              O Cooper lê o relato de cada vítima, extrai as pistas e liga os casos que repetem a mesma chave Pix,
              o mesmo telefone ou a mesma conta laranja.
            </p>
            <div class="lp-hero__ctas" data-intro>
              <button type="button" class="m-btn m-btn--cheio" data-ir-app="relato-novo">Testar um relato ${seta}</button>
              <a class="m-btn m-btn--vidro" href="#como">Ver como funciona</a>
            </div>
          </div>
        </div>
        <div class="lp-wrap lp-hero__base" data-intro>
          <div class="lp-vidro lp-status">
            <span class="m-ponto-vivo is-off" id="lp-status-ponto"></span>
            <span id="lp-status-txt">Conectando à API…</span>
          </div>
          <div class="lp-vidro lp-legenda" aria-live="polite">
            <span class="lp-legenda__rot">Em destaque</span>
            <span class="lp-legenda__nome" id="lp-legenda-nome">—</span>
            <span class="lp-legenda__val" id="lp-legenda-val"></span>
            <button type="button" class="lp-pausa" id="lp-pausa" aria-pressed="false" aria-label="Pausar animação do grafo">
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="1.5" width="2.6" height="9" rx="0.8"/><rect x="7.4" y="1.5" width="2.6" height="9" rx="0.8"/></svg>
            </button>
          </div>
        </div>
      </section>

      <section class="lp-sec lp-manifesto" id="manifesto">
        <div class="lp-wrap">
          <p class="m-eyebrow">O problema</p>
          <p class="lp-manifesto__texto" id="lp-manifesto">
            Cada vítima registra o golpe sozinha, num boletim, num banco. Do outro lado, a mesma quadrilha repete
            a chave, o telefone e o roteiro. O Cooper liga os pontos que ninguém está olhando junto.
          </p>
          <dl class="lp-fatos" id="lp-fatos">
            <div><dt>relatos no conjunto de teste</dt><dd data-fato="relatos">—</dd></div>
            <div><dt>quadrilhas encontradas</dt><dd data-fato="grupos">—</dd></div>
            <div><dt>dos relatos ligados a um grupo</dt><dd data-fato="pct">—</dd></div>
            <div><dt>em prejuízo agrupado</dt><dd data-fato="prejuizo">—</dd></div>
          </dl>
        </div>
      </section>

      <section class="lp-sec lp-como" id="como">
        <div class="lp-wrap lp-como__in">
          <div class="lp-como__lado">
            <p class="m-eyebrow">Como funciona</p>
            <h2 class="lp-h2">Do relato ao dossiê, <em>em três passos.</em></h2>
            <ol class="lp-passos">
              <li class="lp-passo is-ativo" data-passo="0">
                <span class="lp-passo__n">01</span>
                <div>
                  <h3>Extrair</h3>
                  <p>Um LLM lê o texto livre da vítima e devolve cada pista com o trecho exato de onde saiu: chave Pix, telefone, banco, valor, roteiro.</p>
                </div>
              </li>
              <li class="lp-passo" data-passo="1">
                <span class="lp-passo__n">02</span>
                <div>
                  <h3>Ligar</h3>
                  <p>Relatos que repetem infraestrutura se juntam. Chave e telefone ligam sozinhos; frase e nome do atendente só reforçam.</p>
                </div>
              </li>
              <li class="lp-passo" data-passo="2">
                <span class="lp-passo__n">03</span>
                <div>
                  <h3>Agir</h3>
                  <p>Cada quadrilha vira um dossiê com prejuízo somado, contas laranja prováveis e próximos passos para o MED 2.0.</p>
                </div>
              </li>
            </ol>
          </div>

          <div class="lp-palco" id="lp-palco">
            <article class="lp-tela is-ativa" data-tela="0">
              <header class="lp-tela__topo">
                <span class="lp-tela__pontos" aria-hidden="true"><i></i><i></i><i></i></span>
                <span>Relato · R-NOVO</span>
                <span class="m-chip lp-chip-cobalto">extração por LLM</span>
              </header>
              <div class="lp-extrair">
                <p class="lp-extrair__texto">${relatoMarcado()}</p>
                <ul class="lp-campos">
                  ${PISTAS_V1.map(
                    ([campo, valor], i) =>
                      `<li class="lp-campo" data-i="${i}"><span>${escapeHtml(campo)}</span><strong>${escapeHtml(valor)}</strong></li>`
                  ).join('')}
                </ul>
              </div>
            </article>

            <article class="lp-tela" data-tela="1">
              <header class="lp-tela__topo">
                <span class="lp-tela__pontos" aria-hidden="true"><i></i><i></i><i></i></span>
                <span>Ligação · R-NOVO</span>
                <span class="m-chip">modo chave + traços</span>
              </header>
              <svg class="lp-ligar" viewBox="0 0 600 300" role="img" aria-label="R-NOVO ligado a três relatos pelo mesmo telefone">
                <g class="lp-ligar__fios">
                  <path class="lp-fio lp-fio--novo" d="M120 150 C 190 150, 210 150, 280 150"/>
                  <path class="lp-fio" d="M280 150 C 350 150, 360 62, 432 62"/>
                  <path class="lp-fio" d="M280 150 C 350 150, 360 150, 432 150"/>
                  <path class="lp-fio" d="M280 150 C 350 150, 360 238, 432 238"/>
                  <path class="lp-fio lp-fio--traco" d="M120 159 C 150 290, 330 300, 432 238"/>
                </g>
                <g class="lp-no lp-no--novo" transform="translate(120 150)"><circle r="9"/><text x="0" y="-36">R-NOVO</text><text class="lp-no__sub" x="0" y="-20">Santander · R$ 2.900</text></g>
                <g class="lp-no lp-no--hub" transform="translate(280 150)"><circle r="12"/><text x="0" y="34">tel · 11 90533-0697</text></g>
                <g class="lp-no" transform="translate(432 62)"><circle r="7"/><text class="lp-no__dir" x="16" y="4">R-014 · Nubank</text></g>
                <g class="lp-no" transform="translate(432 150)"><circle r="7"/><text class="lp-no__dir" x="16" y="4">R-118 · Inter</text></g>
                <g class="lp-no" transform="translate(432 238)"><circle r="7"/><text class="lp-no__dir" x="16" y="4">R-249 · C6 Bank</text></g>
              </svg>
              <footer class="lp-ligar__res">
                <span class="m-chip lp-chip-cobalto">G-01</span>
                <span>Mesmo telefone de retorno do grupo · frase “conta de proteção” reforça</span>
                <span class="lp-conf" aria-label="confiança alta"><i></i><i></i><i></i></span>
              </footer>
            </article>

            <article class="lp-tela" data-tela="2">
              <header class="lp-tela__topo">
                <span class="lp-tela__pontos" aria-hidden="true"><i></i><i></i><i></i></span>
                <span>Dossiê · G-01</span>
                <span class="m-chip lp-chip-ok">confiança alta</span>
              </header>
              <div class="lp-dossie">
                <h4>Falsa central — Ricardo Menezes</h4>
                <div class="lp-dossie__nums">
                  <div><strong>12</strong><span>relatos</span></div>
                  <div><strong>R$ 31.400</strong><span>prejuízo somado</span></div>
                  <div><strong>3</strong><span>bancos de destino</span></div>
                </div>
                <p class="lp-dossie__rot">Próximos passos</p>
                <ul class="lp-dossie__passos">
                  <li>Pedir bloqueio cautelar das contas laranja pelo MED 2.0</li>
                  <li>Enviar o dossiê com as evidências à delegacia da vítima</li>
                  <li>Alertar os bancos de destino sobre o telefone de retorno</li>
                </ul>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section class="lp-sec lp-result" id="resultados">
        <div class="lp-wrap">
          <div class="lp-cab">
            <p class="m-eyebrow">Resultados · conjunto de teste</p>
            <h2 class="lp-h2">Precisão que dá <em>para auditar.</em></h2>
          </div>
          <div class="lp-result__grade">
            <article class="lp-card-escuro">
              <p class="lp-num-grande"><span class="lp-roleta" data-roleta="falsas">0</span></p>
              <h3>ligações falsas</h3>
              <p>Infraestrutura liga sozinha; frase e nome só reforçam. Iscas com o mesmo kit de golpe continuam fora da quadrilha errada.</p>
            </article>
            <article class="lp-stat"><span>Precisão</span><strong class="lp-roleta" data-roleta="precisao">—</strong></article>
            <article class="lp-stat"><span>Revocação</span><strong class="lp-roleta" data-roleta="revocacao">—</strong></article>
            <article class="lp-stat"><span>ARI</span><strong class="lp-roleta" data-roleta="ari">—</strong></article>
            <article class="lp-stat"><span>Quadrilhas recuperadas</span><strong class="lp-roleta" data-roleta="quadrilhas">—</strong></article>
          </div>
          <div class="lp-compara" id="lp-compara">
            <p class="lp-compara__tit">Revocação por modo</p>
            <div class="lp-barra"><span>Só chave Pix</span><div class="lp-barra__trilho"><i data-barra="chave"></i></div><strong data-barra-val="chave">—</strong></div>
            <div class="lp-barra lp-barra--forte"><span>Chave + traços</span><div class="lp-barra__trilho"><i data-barra="completo"></i></div><strong data-barra-val="completo">—</strong></div>
          </div>
          <p class="lp-fonte" id="lp-fonte">Carregando métricas…</p>
        </div>
      </section>

      <section class="lp-sec lp-testar" id="testar">
        <div class="lp-wrap lp-testar__in">
          <div>
            <p class="m-eyebrow">Ao vivo</p>
            <h2 class="lp-h2">Mande um relato. <em>Veja a ligação.</em></h2>
            <p class="lp-texto">Os casos abaixo são relatos de teste. Cada clique chama <code>POST /relatos</code> na API de verdade.</p>
            <div class="lp-casos" role="group" aria-label="Relatos de teste">
              ${TESTE_RAPIDO.map(
                (c) => `<button type="button" class="lp-caso" data-caso="${c.id}"><strong>${c.label}</strong><span>${c.sub}</span></button>`
              ).join('')}
            </div>
            <button type="button" class="m-btn m-btn--fantasma" data-ir-app="relato-novo">Escrever meu relato ${seta}</button>
          </div>
          <div class="lp-console">
            <header class="lp-tela__topo">
              <span class="lp-tela__pontos" aria-hidden="true"><i></i><i></i><i></i></span>
              <span>POST /api/relatos</span>
              <span class="m-chip" id="lp-console-estado">pronto</span>
            </header>
            <div class="lp-console__corpo" id="lp-console" aria-live="polite">
              <p class="lp-console__vazio">Escolha um dos casos de teste para enviar.</p>
            </div>
          </div>
        </div>
      </section>

      <section class="lp-fecho">
        <div class="lp-wrap lp-fecho__in">
          <h2 class="lp-fecho__tit">Ligue o próximo relato <em>antes</em> da próxima vítima.</h2>
          <div class="lp-hero__ctas">
            <button type="button" class="m-btn m-btn--cheio" data-ir-app="relato-novo">Testar um relato ${seta}</button>
            <a class="m-btn m-btn--vidro" href="/painel" target="_blank" rel="noopener">Abrir o painel ↗</a>
          </div>
        </div>
        <footer class="lp-wrap lp-rodape">
          <div class="lp-rodape__in">
            ${marcaHtml({ attrs: 'href="#topo"', traco: 'currentColor', pontos: '#6f86ff' })}
            <span>Protótipo com dados sintéticos · 2026</span>
          </div>
        </footer>
      </section>
    </main>
  </div>
  `
}
