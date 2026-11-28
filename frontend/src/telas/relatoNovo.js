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

  const campos = [
    extracao.nome_recebedor,
    extracao.banco_destino,
    extracao.valor_total,
    extracao.data_fato,
    extracao.canal,
    extracao.roteiro_tipo,
  ]
  campos.forEach((c) => add(c?.evidencia))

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

function grifarTextoComEvidencias(texto, evidencias) {
  if (!texto) return ''
  if (!evidencias || evidencias.length === 0) return escapeHtml(texto)

  const lower = texto.toLowerCase()
  const intervalos = []

  // Prioriza trechos mais longos para evitar recortes fragmentados
  const ordenadas = [...evidencias].sort((a, b) => b.length - a.length)

  for (const ev of ordenadas) {
    const idx = lower.indexOf(ev.toLowerCase())
    if (idx === -1) continue
    const fim = idx + ev.length
    const sobrepoe = intervalos.some(([i, f]) => idx < f && fim > i)
    if (!sobrepoe) {
      intervalos.push([idx, fim])
    }
  }

  if (intervalos.length === 0) return escapeHtml(texto)
  intervalos.sort((a, b) => a[0] - b[0])

  let html = ''
  let cursor = 0
  for (const [ini, fim] of intervalos) {
    if (ini > cursor) {
      html += escapeHtml(texto.slice(cursor, ini))
    }
    html += `<mark class="cooper-evidencia">${escapeHtml(texto.slice(ini, fim))}</mark>`
    cursor = fim
  }
  if (cursor < texto.length) {
    html += escapeHtml(texto.slice(cursor))
  }
  return html
}

function chipConfianca(confianca, grupoId) {
  if (!grupoId) {
    return `<span class="cooper-chip cooper-chip--confirmado"><span class="cooper-chip__dot"></span>Caso novo (isolado)</span>`
  }
  if (confianca === 'alta') {
    return `<span class="cooper-chip cooper-chip--risco"><span class="cooper-chip__dot"></span>Confiança alta</span>`
  }
  if (confianca === 'media') {
    return `<span class="cooper-chip cooper-chip--analise"><span class="cooper-chip__dot"></span>Confiança média</span>`
  }
  return `<span class="cooper-chip cooper-chip--analise"><span class="cooper-chip__dot"></span>Confiança baixa (sugestão)</span>`
}

function formatarValor(valor) {
  if (!valor) return null
  const num = Number(String(valor).replace(/[^\d.,]/g, '').replace(',', '.'))
  if (!Number.isNaN(num) && num > 0) {
    return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  }
  return valor
}

function renderCampoTraco(rotulo, campo, tipoPeso) {
  if (!campo || !campo.valor) return ''
  const badge =
    tipoPeso === 'infra'
      ? '<span class="cooper-tag cooper-tag--infra">Infraestrutura</span>'
      : '<span class="cooper-tag cooper-tag--reforco">Reforço</span>'
  return `
    <div class="cooper-pista">
      <div class="cooper-pista__topo">
        <span class="cooper-pista__rotulo">${escapeHtml(rotulo)}</span>
        ${badge}
      </div>
      <div class="cooper-pista__valor cooper-mono">${escapeHtml(campo.valor)}</div>
      ${
        campo.evidencia
          ? `<div class="cooper-pista__evidencia"><mark class="cooper-evidencia">${escapeHtml(campo.evidencia)}</mark></div>`
          : ''
      }
    </div>
  `
}

function renderResultado(res, textoOriginal, options) {
  const ex = res.extracao || {}
  const ass = ex.assinatura || {}
  const evidencias = coletarEvidencias(ex)
  const temGrupo = Boolean(res.grupo_id)

  const chaves = (ex.chaves_pix || []).filter((c) => c && c.valor)
  const telefones = (ex.telefones_golpista || []).filter((t) => t && t.valor)
  const tracos = (res.tracos || []).filter(Boolean)

  const assinaturaHtml = [
    renderCampoTraco('Telefone de contato', ass.telefone_contato, 'infra'),
    renderCampoTraco('Link / perfil', ass.link_perfil, 'infra'),
    renderCampoTraco('Nome do atendente', ass.nome_atendente, 'reforco'),
    renderCampoTraco('Protocolo', ass.protocolo, 'reforco'),
    renderCampoTraco('Frase típica', ass.frase_tipica, 'reforco'),
  ]
    .filter(Boolean)
    .join('')

  const dadosGerais = [
    ex.roteiro_tipo?.valor && {
      k: 'Roteiro',
      v: ROTEIRO_LABEL[ex.roteiro_tipo.valor] || ex.roteiro_tipo.valor,
    },
    ex.canal?.valor && {
      k: 'Canal',
      v: CANAL_LABEL[ex.canal.valor] || ex.canal.valor,
    },
    ex.valor_total?.valor && {
      k: 'Valor estimado',
      v: formatarValor(ex.valor_total.valor),
    },
    ex.banco_destino?.valor && { k: 'Banco de destino', v: ex.banco_destino.valor },
    ex.nome_recebedor?.valor && { k: 'Recebedor', v: ex.nome_recebedor.valor },
    ex.data_fato?.valor && { k: 'Data do fato', v: ex.data_fato.valor },
  ].filter(Boolean)

  return `
    <section class="cooper-resultado" aria-live="polite">
      <div class="cooper-card cooper-card--decisao ${temGrupo ? 'cooper-card--ligado' : 'cooper-card--isolado'}">
        <div class="cooper-decisao__topo">
          <div>
            <div class="cooper-decisao__eyebrow">
              <span>Resultado da análise</span>
              <span class="cooper-mono cooper-id">${escapeHtml(res.relato_id || 'R-NOVO')}</span>
              ${res.extracao_por_regras ? '<span class="cooper-tag cooper-tag--mock">Demonstração · extração por regras</span>' : ''}
            </div>
            <h2 class="cooper-decisao__titulo">
              ${
                temGrupo
                  ? `Ligado ao grupo <span class="cooper-mono cooper-cobalto">${escapeHtml(res.grupo_id)}</span>`
                  : 'Nenhum grupo — caso novo'
              }
            </h2>
          </div>
          <div class="cooper-decisao__status">
            ${chipConfianca(res.confianca, res.grupo_id)}
          </div>
        </div>

        <p class="cooper-decisao__motivo">${escapeHtml(res.motivo || 'Sem motivo detalhado retornado.')}</p>
        ${res.extracao_por_regras ? '<p class="cooper-meta">O resultado é preliminar. As regras não distinguem o papel de cada telefone; confirme as pistas antes de agir.</p>' : ''}

        ${
          tracos.length > 0
            ? `
          <div class="cooper-tracos-lista">
            <span class="cooper-tracos-lista__label">Traços que ligaram:</span>
            ${tracos.map((t) => `<span class="cooper-traco-pill cooper-mono">${escapeHtml(t)}</span>`).join('')}
          </div>
        `
            : ''
        }

        ${
          ex.revisar
            ? `<div class="cooper-alerta-revisar">Extração marcada para revisão humana (falha parcial do modelo).</div>`
            : ''
        }

        ${
          temGrupo && typeof options?.onAbrirGrupo === 'function'
            ? `
          <div class="cooper-decisao__acoes">
            <button type="button" class="cooper-btn cooper-btn--cobalto" data-abrir-grupo="${escapeHtml(res.grupo_id)}">
              Abrir grupo ${escapeHtml(res.grupo_id)}
            </button>
          </div>
        `
            : ''
        }
      </div>

      <div class="cooper-grid-2">
        <div class="cooper-card">
          <div class="cooper-card__header">
            <h3>Relato com evidências grifadas</h3>
            <span class="cooper-meta">${evidencias.length} trecho${evidencias.length === 1 ? '' : 's'} destacado${evidencias.length === 1 ? '' : 's'}</span>
          </div>
          <p class="cooper-texto-relato">${grifarTextoComEvidencias(textoOriginal, evidencias)}</p>
          ${
            ex.roteiro_resumo?.valor
              ? `<div class="cooper-resumo-box"><strong>Resumo extraído:</strong> ${escapeHtml(ex.roteiro_resumo.valor)}</div>`
              : ''
          }
        </div>

        <div class="cooper-card">
          <div class="cooper-card__header">
            <h3>Pistas extraídas</h3>
            <span class="cooper-meta">Chaves, telefones e assinatura</span>
          </div>

          <div class="cooper-bloco-pistas">
            <h4>Chaves Pix e telefones</h4>
            ${
              chaves.length === 0 && telefones.length === 0
                ? '<p class="cooper-vazio">Nenhuma chave Pix ou telefone identificado no texto.</p>'
                : `
              <div class="cooper-pistas-stack">
                ${chaves
                  .map(
                    (c) => `
                  <div class="cooper-pista">
                    <div class="cooper-pista__topo">
                      <span class="cooper-pista__rotulo">Chave Pix (${escapeHtml(c.tipo || 'indefinida')})</span>
                      <span class="cooper-tag cooper-tag--chave">Chave Pix</span>
                    </div>
                    <div class="cooper-pista__valor cooper-mono cooper-cobalto">${escapeHtml(c.valor)}</div>
                    ${
                      c.evidencia
                        ? `<div class="cooper-pista__evidencia"><mark class="cooper-evidencia">${escapeHtml(c.evidencia)}</mark></div>`
                        : ''
                    }
                  </div>
                `
                  )
                  .join('')}
                ${telefones
                  .map(
                    (t) => `
                  <div class="cooper-pista">
                    <div class="cooper-pista__topo">
                      <span class="cooper-pista__rotulo">${res.extracao_por_regras ? 'Telefone mencionado' : 'Telefone do golpista'}</span>
                      <span class="cooper-tag cooper-tag--infra">Núcleo</span>
                    </div>
                    <div class="cooper-pista__valor cooper-mono">${escapeHtml(t.valor)}</div>
                    ${
                      t.evidencia
                        ? `<div class="cooper-pista__evidencia"><mark class="cooper-evidencia">${escapeHtml(t.evidencia)}</mark></div>`
                        : ''
                    }
                  </div>
                `
                  )
                  .join('')}
              </div>
            `
            }
          </div>

          <div class="cooper-bloco-pistas">
            <h4>Assinatura da quadrilha</h4>
            ${
              assinaturaHtml
                ? `<div class="cooper-pistas-stack">${assinaturaHtml}</div>`
                : '<p class="cooper-vazio">Nenhum traço de assinatura identificado.</p>'
            }
          </div>

          ${
            dadosGerais.length > 0
              ? `
            <div class="cooper-bloco-pistas">
              <h4>Contexto do golpe</h4>
              <dl class="cooper-dl">
                ${dadosGerais
                  .map(
                    (item) => `
                  <div class="cooper-dl__item">
                    <dt>${escapeHtml(item.k)}</dt>
                    <dd>${escapeHtml(item.v)}</dd>
                  </div>
                `
                  )
                  .join('')}
              </dl>
            </div>
          `
              : ''
          }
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
          <h1 class="cooper-titulo">Analisar relato novo</h1>
          <p class="cooper-subtitulo">
            Cole um relato de contestação do MED 2.0 ou teste com um dos casos prontos. O Cooper extrai as pistas com evidência e verifica se o golpe pertence a uma quadrilha ativa.
          </p>
        </div>
      </header>

      <section class="cooper-card cooper-card--form">
        <div class="cooper-exemplos">
          <div class="cooper-exemplos__label">Exemplos prontos para teste ao vivo:</div>
          <div class="cooper-exemplos__botoes" role="group" aria-label="Exemplos de relato">
            ${EXEMPLOS_AO_VIVO.map(
              (ex) => `
              <button type="button" class="cooper-exemplo-btn" data-exemplo-id="${escapeHtml(ex.id)}">
                <span class="cooper-exemplo-btn__titulo">${escapeHtml(ex.titulo)}</span>
                <span class="cooper-exemplo-btn__sub">${escapeHtml(ex.subtitulo)}</span>
              </button>
            `
            ).join('')}
          </div>
        </div>

        <form class="cooper-form" id="cooper-form-relato">
          <label class="cooper-label" for="cooper-texto-relato">Texto do relato da vítima</label>
          <textarea
            id="cooper-texto-relato"
            class="cooper-textarea"
            rows="6"
            placeholder="Descreva ou cole o relato do golpe (chave Pix, telefone de contato, nome do atendente, protocolo, link ou perfil, valor e banco de destino)..."
            required
          ></textarea>
          <div class="cooper-form__rodape">
            <span class="cooper-meta" id="cooper-contador-chars">0 caracteres</span>
            <div class="cooper-form__acoes">
              <button type="button" class="cooper-btn cooper-btn--tinta" id="cooper-btn-limpar">Limpar</button>
              <button type="submit" class="cooper-btn cooper-btn--cobalto" id="cooper-btn-analisar">Analisar relato</button>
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
      botoesExemplo.forEach((b) => b.classList.remove('is-active'))
      btn.classList.add('is-active')
      textarea.value = exemplo.texto
      atualizarContador()
      textarea.focus()
    })
  })

  btnLimpar.addEventListener('click', () => {
    textarea.value = ''
    atualizarContador()
    botoesExemplo.forEach((b) => b.classList.remove('is-active'))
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
      <div class="cooper-card cooper-loading">
        <div class="cooper-spinner" aria-hidden="true"></div>
        <div>
          <strong>Extraindo pistas e cruzando com os grupos ativos...</strong>
          <p class="cooper-meta">Verificando chaves Pix, telefones e infraestrutura repetida.</p>
        </div>
      </div>
    `

    try {
      const { data, origem } = await enviarRelato(texto)
      saida.innerHTML = renderResultado(data, texto, options)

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
        <div class="cooper-card cooper-erro">
          <strong>Não foi possível analisar o relato.</strong>
          <p class="cooper-meta">${escapeHtml(err.message)}</p>
        </div>
      `
    } finally {
      btnAnalisar.disabled = false
      btnAnalisar.textContent = 'Analisar relato'
    }
  })
}
