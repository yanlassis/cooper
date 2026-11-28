import { enviarRelato } from '../api/cooperApi.js'
import { EXEMPLOS_AO_VIVO } from '../dados/exemplosAoVivo.js'
import { escapeHtml } from '../escapeHtml.js'

const ROTEIRO_LABEL = {
  falsa_central: 'Falsa central do banco',
  falso_parente: 'Falso parente',
  loja_falsa: 'Loja falsa',
  outro: 'Outro roteiro',
}

const CANAL_LABEL = {
  ligacao: 'Ligação telefônica',
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
  site: 'Site',
  sms: 'SMS',
}


function coletarEvidencias(extracao) {
  if (!extracao) return []
  const trechos = new Set()
  const add = (ev) => {
    if (ev && typeof ev === 'string' && ev.trim().length >= 3) {
      trechos.add(ev.trim())
    }
  }
  ;(extracao.chaves_pix || []).forEach((c) => add(c?.evidencia))
  ;(extracao.telefones_golpista || []).forEach((t) => add(t?.evidencia))
  ;(extracao.sinais || []).forEach((s) => add(s?.evidencia))

  ;[
    extracao.nome_recebedor,
    extracao.banco_destino,
    extracao.valor_total,
    extracao.data_fato,
    extracao.canal,
    extracao.roteiro_tipo,
  ].forEach((c) => add(c?.evidencia))

  const ass = extracao.assinatura
  if (ass) {
    ;[
      ass.telefone_contato,
      ass.link_perfil,
      ass.nome_atendente,
      ass.protocolo,
      ass.frase_tipica,
    ].forEach((c) => add(c?.evidencia))
  }

  return Array.from(trechos)
}

function grifarTextoComEvidencias(texto, evidencias, destacar = true) {
  if (!texto) return ''
  if (!destacar || !evidencias || evidencias.length === 0) return escapeHtml(texto)

  const lower = texto.toLowerCase()
  const intervalos = []
  const ordenadas = [...evidencias].sort((a, b) => b.length - a.length)

  for (const ev of ordenadas) {
    const idx = lower.indexOf(ev.toLowerCase())
    if (idx === -1) continue
    const fim = idx + ev.length
    const sobrepoe = intervalos.some(([i, f]) => idx < f && fim > i)
    if (!sobrepoe) intervalos.push([idx, fim])
  }

  if (intervalos.length === 0) return escapeHtml(texto)
  intervalos.sort((a, b) => a[0] - b[0])

  let html = ''
  let cursor = 0
  for (const [ini, fim] of intervalos) {
    if (ini > cursor) html += escapeHtml(texto.slice(cursor, ini))
    html += `<mark class="cooper-evidencia">${escapeHtml(texto.slice(ini, fim))}</mark>`
    cursor = fim
  }
  if (cursor < texto.length) html += escapeHtml(texto.slice(cursor))
  return html
}

function tagConfianca(confianca, grupoId) {
  if (!grupoId) {
    return `<span class="cooper-tag cooper-tag--ok">Caso novo</span>`
  }
  if (confianca === 'alta') {
    return `<span class="cooper-tag cooper-tag--risco">Confiança alta</span>`
  }
  if (confianca === 'media') {
    return `<span class="cooper-tag cooper-tag--atencao">Confiança média</span>`
  }
  return `<span class="cooper-tag cooper-tag--atencao">Sugestão (baixa)</span>`
}

function formatarValor(valor) {
  if (!valor) return null
  const num = Number(String(valor).replace(/[^\d.,]/g, '').replace(',', '.'))
  if (!Number.isNaN(num) && num > 0) {
    return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  }
  return valor
}

function linhaTabela(rotulo, valor, tagHtml = '', evidencia = '') {
  if (!valor) return ''
  return `
    <tr>
      <th>${escapeHtml(rotulo)}</th>
      <td>
        <div class="cooper-tabela__val">
          <span>${escapeHtml(valor)}</span>
          ${tagHtml}
        </div>
        ${evidencia ? `<div class="cooper-tabela__ev"><mark class="cooper-evidencia">${escapeHtml(evidencia)}</mark></div>` : ''}
      </td>
    </tr>
  `
}

function renderResultado(res, textoOriginal, origem, options) {
  const ex = res.extracao || {}
  const ass = ex.assinatura || {}
  const evidencias = coletarEvidencias(ex)
  const temGrupo = Boolean(res.grupo_id)

  const chaves = (ex.chaves_pix || []).filter((c) => c && c.valor)
  const telefones = (ex.telefones_golpista || []).filter((t) => t && t.valor)
  const tracos = (res.tracos || []).filter(Boolean)

  const linhasCampos = [
    ...chaves.map((c) =>
      linhaTabela(
        `Chave Pix (${c.tipo || 'indefinida'})`,
        c.valor,
        `<span class="cooper-tag cooper-tag--acento">Chave Pix</span>`,
        c.evidencia
      )
    ),
    ...telefones.map((t) =>
      linhaTabela(
        res.extracao_por_regras ? 'Telefone mencionado' : 'Telefone do golpista',
        t.valor,
        `<span class="cooper-tag">Núcleo</span>`,
        t.evidencia
      )
    ),
    linhaTabela(
      'Telefone de contato',
      ass.telefone_contato?.valor,
      `<span class="cooper-tag cooper-tag--acento">Infraestrutura</span>`,
      ass.telefone_contato?.evidencia
    ),
    linhaTabela(
      'Link ou perfil',
      ass.link_perfil?.valor,
      `<span class="cooper-tag cooper-tag--acento">Infraestrutura</span>`,
      ass.link_perfil?.evidencia
    ),
    linhaTabela(
      'Nome do atendente',
      ass.nome_atendente?.valor,
      `<span class="cooper-tag">Reforço</span>`,
      ass.nome_atendente?.evidencia
    ),
    linhaTabela(
      'Protocolo',
      ass.protocolo?.valor,
      `<span class="cooper-tag">Reforço</span>`,
      ass.protocolo?.evidencia
    ),
    linhaTabela(
      'Frase típica',
      ass.frase_tipica?.valor,
      `<span class="cooper-tag">Reforço</span>`,
      ass.frase_tipica?.evidencia
    ),
    linhaTabela(
      'Roteiro',
      ex.roteiro_tipo?.valor ? ROTEIRO_LABEL[ex.roteiro_tipo.valor] || ex.roteiro_tipo.valor : null
    ),
    linhaTabela(
      'Canal',
      ex.canal?.valor ? CANAL_LABEL[ex.canal.valor] || ex.canal.valor : null
    ),
    linhaTabela('Valor estimado', formatarValor(ex.valor_total?.valor)),
    linhaTabela('Banco de destino', ex.banco_destino?.valor),
    linhaTabela('Recebedor', ex.nome_recebedor?.valor),
    linhaTabela('Data do fato', ex.data_fato?.valor),
  ]
    .filter(Boolean)
    .join('')

  return `
    <section class="cooper-resultado" aria-live="polite">
      <div class="cooper-painel cooper-painel--decisao">
        <div class="cooper-painel__topo">
          <div class="cooper-decisao__meta">
            <span>Resultado</span>
            <span class="cooper-tag">${escapeHtml(res.relato_id || 'R-NOVO')}</span>
            ${res.extracao_por_regras ? '<span class="cooper-tag cooper-tag--atencao">Demonstração · extração por regras</span>' : ''}
          </div>
          ${tagConfianca(res.confianca, res.grupo_id)}
        </div>

        <div class="cooper-painel__corpo">
          <h2 class="cooper-decisao__titulo">
            ${
              temGrupo
                ? `Ligado ao grupo <span class="cooper-cobalto">${escapeHtml(res.grupo_id)}</span>`
                : 'Nenhum grupo — caso novo'
            }
          </h2>
          <p class="cooper-body cooper-decisao__motivo">${escapeHtml(res.motivo || 'Sem motivo detalhado retornado.')}</p>
          ${res.extracao_por_regras ? '<p class="cooper-label-muted">O resultado é preliminar. As regras não distinguem o papel de cada telefone; confirme as pistas antes de agir.</p>' : ''}

          ${
            tracos.length > 0
              ? `
            <div class="cooper-tracos-lista">
              <span class="cooper-label-muted">Traços que ligaram</span>
              ${tracos.map((t) => `<span class="cooper-tag">${escapeHtml(t)}</span>`).join('')}
            </div>
          `
              : ''
          }

          ${(res.kits || [])
            .filter((k) => k && k.nome)
            .map(
              (k) => `
            <div class="cooper-tracos-lista">
              <span class="cooper-label-muted">Kit de golpe conhecido: ${escapeHtml(k.nome)}</span>
              <span class="cooper-label-muted">Trecho: “${escapeHtml(k.trecho || '')}” · frase de kit, não liga relatos sozinha</span>
            </div>`
            )
            .join('')}

          ${
            ex.revisar
              ? `<div class="cooper-alerta-revisar">Extração marcada para revisão humana (falha parcial do modelo).</div>`
              : ''
          }

          ${
            temGrupo && typeof options?.onAbrirGrupo === 'function'
              ? `
            <div class="cooper-decisao__acoes">
              <button type="button" class="cooper-btn" data-abrir-grupo="${escapeHtml(res.grupo_id)}">
                Abrir grupo ${escapeHtml(res.grupo_id)}
              </button>
            </div>
          `
              : ''
          }
        </div>
      </div>

      <div class="cooper-grid-2">
        <div class="cooper-painel">
          <div class="cooper-painel__topo">
            <h3>Relato com evidências</h3>
            <label class="cooper-switch-wrap">
              <span>Destacar os trechos</span>
              <input type="checkbox" class="cooper-switch-input" id="cooper-toggle-evidencias" checked />
              <span class="cooper-switch" aria-hidden="true"></span>
            </label>
          </div>
          <div class="cooper-painel__corpo">
            <div class="cooper-bloco-texto" id="cooper-texto-grifado">${grifarTextoComEvidencias(textoOriginal, evidencias, true)}</div>
            <div class="cooper-bloco-rodape">
              <span class="cooper-label-muted">${evidencias.length} trecho${evidencias.length === 1 ? '' : 's'} de evidência</span>
              ${ex.roteiro_resumo?.valor ? `<span class="cooper-label-muted">${escapeHtml(ex.roteiro_resumo.valor)}</span>` : ''}
            </div>
          </div>
        </div>

        <div class="cooper-painel">
          <div class="cooper-painel__topo">
            <h3>Campos extraídos</h3>
            <span class="cooper-label-muted">Saída estruturada</span>
          </div>
          <div class="cooper-painel__corpo cooper-painel__corpo--tabela">
            ${
              linhasCampos
                ? `<table class="cooper-tabela"><tbody>${linhasCampos}</tbody></table>`
                : '<p class="cooper-vazio">Nenhum campo estruturado identificado neste relato.</p>'
            }
          </div>
        </div>
      </div>
    </section>
  `
}

export function renderRelatoNovo(container, options = {}) {
  container.innerHTML = `
    <div class="cooper-pagina">
      <header class="cooper-pagina__header">
        <div>
          <span class="cooper-eyebrow">Teste ao vivo · POST /relatos</span>
          <h1 class="cooper-headline">Analisar relato novo</h1>
          <p class="cooper-body cooper-subtitulo">
            Cole um relato de contestação do MED 2.0 ou selecione um caso pronto. O Cooper extrai as pistas com evidência e verifica se o golpe pertence a uma quadrilha ativa.
          </p>
        </div>
      </header>

      <section class="cooper-demo-container">
        <div class="cooper-demo-controles">
          <span class="cooper-label-muted">Casos prontos para teste ao vivo</span>
          <div class="cooper-radio-lista" role="radiogroup" aria-label="Exemplos de relato">
            ${EXEMPLOS_AO_VIVO.map(
              (ex) => `
              <button type="button" class="cooper-radio-linha" data-exemplo-id="${escapeHtml(ex.id)}" role="radio" aria-checked="false">
                <span class="cooper-radio-ponto" aria-hidden="true"></span>
                <span class="cooper-radio-texto">
                  <strong>${escapeHtml(ex.titulo)}</strong>
                  <span>${escapeHtml(ex.subtitulo)}</span>
                </span>
              </button>
            `
            ).join('')}
          </div>
        </div>

        <form class="cooper-demo-form" id="cooper-form-relato">
          <label class="cooper-label-muted" for="cooper-texto-relato">Texto do relato da vítima</label>
          <textarea
            id="cooper-texto-relato"
            class="cooper-textarea"
            rows="7"
            placeholder="Descreva ou cole o relato do golpe (chave Pix, telefone de contato, nome do atendente, protocolo, link ou perfil, valor e banco de destino)..."
            required
          ></textarea>
          <div class="cooper-form__rodape">
            <span class="cooper-label-muted" id="cooper-contador-chars">0 caracteres</span>
            <div class="cooper-form__acoes">
              <button type="button" class="cooper-link" id="cooper-btn-limpar">Limpar</button>
              <button type="submit" class="cooper-btn" id="cooper-btn-analisar">Analisar relato</button>
            </div>
          </div>
        </form>
      </section>

      <div id="cooper-relato-saida"></div>
    </div>
  `

  const form = container.querySelector('#cooper-form-relato')
  const textarea = container.querySelector('#cooper-texto-relato')
  const contador = container.querySelector('#cooper-contador-chars')
  const btnLimpar = container.querySelector('#cooper-btn-limpar')
  const btnAnalisar = container.querySelector('#cooper-btn-analisar')
  const saida = container.querySelector('#cooper-relato-saida')
  const botoesExemplo = container.querySelectorAll('[data-exemplo-id]')

  const atualizarContador = () => {
    const n = textarea.value.trim().length
    contador.textContent = `${n} caractere${n === 1 ? '' : 's'}`
  }

  textarea.addEventListener('input', atualizarContador)

  botoesExemplo.forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-exemplo-id')
      const exemplo = EXEMPLOS_AO_VIVO.find((e) => e.id === id)
      if (!exemplo) return
      botoesExemplo.forEach((b) => {
        const ativo = b === btn
        b.classList.toggle('is-active', ativo)
        b.setAttribute('aria-checked', String(ativo))
      })
      textarea.value = exemplo.texto
      atualizarContador()
      textarea.focus()
    })
  })

  btnLimpar.addEventListener('click', () => {
    textarea.value = ''
    atualizarContador()
    botoesExemplo.forEach((b) => {
      b.classList.remove('is-active')
      b.setAttribute('aria-checked', 'false')
    })
    saida.innerHTML = ''
    textarea.focus()
  })

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const texto = textarea.value.trim()
    if (!texto) return

    btnAnalisar.disabled = true
    btnAnalisar.textContent = 'Analisando...'
    saida.innerHTML = `
      <div class="cooper-painel cooper-loading">
        <div class="cooper-spinner" aria-hidden="true"></div>
        <div>
          <strong>Extraindo pistas e cruzando com os grupos ativos...</strong>
          <p class="cooper-label-muted">Verificando chaves Pix, telefones e infraestrutura repetida.</p>
        </div>
      </div>
    `

    try {
      const { data, origem } = await enviarRelato(texto)
      saida.innerHTML = renderResultado(data, texto, origem, options)

      const evidencias = coletarEvidencias(data.extracao)
      const toggle = saida.querySelector('#cooper-toggle-evidencias')
      const textoEl = saida.querySelector('#cooper-texto-grifado')
      if (toggle && textoEl) {
        toggle.addEventListener('change', () => {
          textoEl.innerHTML = grifarTextoComEvidencias(texto, evidencias, toggle.checked)
        })
      }

      const btnGrupo = saida.querySelector('[data-abrir-grupo]')
      if (btnGrupo && typeof options.onAbrirGrupo === 'function') {
        btnGrupo.addEventListener('click', () => {
          options.onAbrirGrupo(btnGrupo.getAttribute('data-abrir-grupo'))
        })
      }

      if (typeof options.onRelatoAnalisado === 'function') {
        options.onRelatoAnalisado(data, origem)
      }
    } catch (err) {
      saida.innerHTML = `
        <div class="cooper-painel cooper-erro">
          <strong>Não foi possível analisar o relato.</strong>
          <p class="cooper-label-muted">${escapeHtml(err.message)}</p>
        </div>
      `
    } finally {
      btnAnalisar.disabled = false
      btnAnalisar.textContent = 'Analisar relato'
    }
  })
}
