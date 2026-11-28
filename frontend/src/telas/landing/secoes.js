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
        ${marcaHtml({ attrs: 'href="#topo" aria-label="Cooper, início"', traco: 'currentColor', pontos: '#2a45e0' })}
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
      <section class="lp-heroi" id="topo" aria-label="Apresentação">
        <div class="lp-heroi__palco">
          <h1 class="lp-heroi__tit"><span class="a">O Cooper vê</span> <span class="b">a quadrilha.</span></h1>

          <div class="lp-rolo" aria-label="Três relatos de bancos diferentes que o Cooper liga à mesma quadrilha">
            <div class="lp-rolo__trilho" id="lp-trilho">
              <div class="lp-quadro">
                <div class="lp-relato">
                  <div class="lp-relato__topo"><span class="lp-relato__banco">Banco do Brasil</span><span class="lp-relato__id">R-118 · Recife</span></div>
                  <p>Recebeu ligação de quem dizia ser <mark>Rafael, da central de segurança</mark>. Ele passou o <mark>protocolo SEG-40917</mark> e pediu para mover o saldo para uma conta de proteção no <mark>Banco Inter</mark>.</p>
                  <div class="lp-relato__pe"><span class="lp-tag">R$ 2.480</span><span class="lp-tag">03/10</span></div>
                </div>
              </div>
              <div class="lp-quadro">
                <div class="lp-relato">
                  <div class="lp-relato__topo"><span class="lp-relato__banco">Caixa</span><span class="lp-relato__id">R-157 · Belo Horizonte</span></div>
                  <p>A vítima, 71 anos, conta que o <mark>"Rafael"</mark> sabia o nome completo e parte do CPF. Passou o <mark>protocolo SEG-41388</mark> e a chave aleatória de uma conta no <mark>Banco Inter</mark>.</p>
                  <div class="lp-relato__pe"><span class="lp-tag">R$ 4.100</span><span class="lp-tag">09/10</span></div>
                </div>
              </div>
              <div class="lp-quadro">
                <div class="lp-relato">
                  <div class="lp-relato__topo"><span class="lp-relato__banco">Nubank</span><span class="lp-relato__id">R-203 · Porto Alegre</span></div>
                  <p>Ligaram dizendo que o cartão foi clonado. O atendente, <mark>Rafael</mark>, pediu um código do SMS e passou o <mark>protocolo SEG-42051</mark>. O Pix caiu numa conta do <mark>Banco Inter</mark>.</p>
                  <div class="lp-relato__pe"><span class="lp-tag">R$ 1.250</span><span class="lp-tag">17/10</span></div>
                </div>
              </div>
              <div class="lp-quadro lp-quadro--final">
                <div class="lp-relato">
                  <div class="lp-relato__topo"><span class="lp-relato__banco">Uma quadrilha · falsa central</span><span class="lp-tag lp-tag--acc">3 relatos</span></div>
                  <p>Três bancos, três chaves Pix diferentes. O mesmo <b>"Rafael"</b>, o mesmo <b>protocolo SEG-</b> e o mesmo <b>banco de destino</b>. Para o Cooper, é uma quadrilha só.</p>
                  <div class="lp-relato__pe"><span class="lp-tag lp-tag--risco">quadrilha provável</span><span class="lp-tag">03–17/10</span></div>
                </div>
              </div>
            </div>
          </div>

          <div class="lp-heroi__apoio">
            <p>Cada banco vê só o golpe do próprio cliente. O Cooper lê os relatos das vítimas, liga os casos da mesma quadrilha e entrega ao analista um dossiê com as provas.</p>
            <button type="button" class="m-btn m-btn--cheio" data-ir-app="relato-novo">Testar um relato</button>
          </div>
          <p class="lp-heroi__contador" aria-live="polite"><b id="lp-cont-n">1 relato lido</b> · <span id="lp-cont-t">um banco, um golpe</span></p>
        </div>
      </section>

      <section class="lp-sec lp-rede" id="rede">
        <div class="lp-wrap">
          <div class="lp-cab">
            <h2 class="lp-h2">Cada ponto é um relato. <em>Cada linha, uma pista em comum.</em></h2>
            <p class="lp-texto">O conjunto de teste, ligado pelo Cooper. Arraste os pontos e passe o mouse para ver o relato, a chave ou a ligação.</p>
          </div>
          <div class="lp-rede__quadro">
            <canvas class="lp-rede__canvas" id="lp-grafo" aria-label="Grafo de relatos ligados por chave Pix, telefone e traços em comum"></canvas>
            <button type="button" class="lp-pausa" id="lp-pausa" aria-pressed="false" aria-label="Pausar animação do grafo">
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="1.5" width="2.6" height="9" rx="0.8"/><rect x="7.4" y="1.5" width="2.6" height="9" rx="0.8"/></svg>
            </button>
            <div class="lp-info" id="lp-info" role="status" aria-live="polite" hidden></div>
          </div>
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
            <a class="lp-link" href="/painel" target="_blank" rel="noopener">Abrir o painel ↗</a>
          </div>
        </div>
        <footer class="lp-wrap lp-rodape">
          <div class="lp-rodape__in">
            ${marcaHtml({ attrs: 'href="#topo"', traco: 'currentColor', pontos: '#2a45e0' })}
            <span>Protótipo com dados sintéticos · 2026</span>
          </div>
        </footer>
      </section>
    </main>
  </div>
  `
}
