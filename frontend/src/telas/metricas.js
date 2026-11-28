import { buscarMetricas } from '../api/cooperApi.js'
import { escapeHtml } from '../escapeHtml.js'

function pct(v) {
  return `${(Number(v || 0) * 100).toFixed(1).replace('.', ',')}%`
}

function dec(v) {
  return Number(v || 0).toFixed(2).replace('.', ',')
}

function barra(rotulo, valor, destaque = false) {
  const largura = Math.max(0, Math.min(100, Number(valor || 0) * 100))
  return `
    <div class="cooper-metrica-barra">
      <div class="cooper-metrica-barra__topo">
        <span>${rotulo}</span>
        <strong class="cooper-mono">${pct(valor)}</strong>
      </div>
      <div class="cooper-metrica-barra__trilho">
        <div class="cooper-metrica-barra__fill ${destaque ? 'is-cobalto' : 'is-tinta'}" style="width: ${largura}%"></div>
      </div>
    </div>
  `
}

function cardModo(titulo, subtitulo, dados, destaque = false) {
  const falsasZero = Number(dados.ligacoes_falsas) === 0
  const chipFalsas = falsasZero
    ? `<span class="cooper-chip cooper-chip--confirmado"><span class="cooper-chip__dot"></span>0 ligações falsas</span>`
    : `<span class="cooper-chip cooper-chip--risco"><span class="cooper-chip__dot"></span>${escapeHtml(dados.ligacoes_falsas)} ligações falsas</span>`

  return `
    <article class="cooper-card ${destaque ? 'cooper-card--destaque' : ''}">
      <div class="cooper-card__header">
        <div>
          <span class="cooper-eyebrow">${subtitulo}</span>
          <h2>${titulo}</h2>
        </div>
        ${chipFalsas}
      </div>

      <div class="cooper-kpis-mini">
        <div class="cooper-kpi-mini">
          <span class="cooper-kpi-mini__label">Quadrilhas recuperadas</span>
          <strong class="cooper-kpi-mini__num cooper-mono ${destaque ? 'cooper-cobalto' : ''}">
            ${escapeHtml(dados.quadrilhas_recuperadas)}/${escapeHtml(dados.quadrilhas_total)}
          </strong>
          <span class="cooper-meta">pureza ≥ 90% e cobertura ≥ 80%</span>
        </div>
        <div class="cooper-kpi-mini">
          <span class="cooper-kpi-mini__label">ARI</span>
          <strong class="cooper-kpi-mini__num cooper-mono ${destaque ? 'cooper-cobalto' : ''}">
            ${dec(dados.ari)}
          </strong>
          <span class="cooper-meta">Adjusted Rand Index</span>
        </div>
        <div class="cooper-kpi-mini">
          <span class="cooper-kpi-mini__label">Isolados sozinhos</span>
          <strong class="cooper-kpi-mini__num cooper-mono">
            ${escapeHtml(dados.isolados_sozinhos)}/${escapeHtml(dados.isolados_total)}
          </strong>
          <span class="cooper-meta">sem falso agrupamento</span>
        </div>
      </div>

      <div class="cooper-barras">
        ${barra('Precisão (pares)', dados.precisao, destaque)}
        ${barra('Revocação (pares)', dados.revocacao, destaque)}
        ${barra('F1 (pares)', dados.f1, destaque)}
      </div>
    </article>
  `
}

export async function renderMetricas(container) {
  container.innerHTML = `
    <div class="cooper-pagina">
      <header class="cooper-pagina__header">
        <div>
          <span class="cooper-eyebrow">Avaliação · GET /metricas</span>
          <h1 class="cooper-titulo">Só chave Pix × Chave + traços</h1>
          <p class="cooper-subtitulo">
            Comparação lado a lado no conjunto de avaliação indicado abaixo.
          </p>
        </div>
        <button type="button" class="cooper-btn cooper-btn--tinta" id="cooper-recarregar-metricas">
          Atualizar
        </button>
      </header>
      <div id="cooper-metricas-corpo">
        <div class="cooper-card cooper-loading">
          <div class="cooper-spinner" aria-hidden="true"></div>
          <div><strong>Carregando métricas...</strong></div>
        </div>
      </div>
    </div>
  `

  const corpo = container.querySelector('#cooper-metricas-corpo')
  const btnAtualizar = container.querySelector('#cooper-recarregar-metricas')

  const carregar = async () => {
    btnAtualizar.disabled = true
    try {
      const { data, origem } = await buscarMetricas()
      const chave = data.chave
      const completo = data.completo
      const ganhoAri = completo.ari - chave.ari
      const fonteTexto = `${data.n_relatos} relatos de ${data.conjunto}, dados sintéticos`

      corpo.innerHTML = `
        <section class="cooper-salvia-banner">
          <div class="cooper-salvia-banner__topo">
            <span class="cooper-eyebrow">Contraste principal</span>
            <span class="cooper-fonte-tag">
              ${escapeHtml(fonteTexto)}${origem === 'mock' ? ' · mock offline' : ''}
            </span>
          </div>
          <div class="cooper-contraste-grid">
            <div class="cooper-contraste-item">
              <span class="cooper-contraste-item__label">Quadrilhas recuperadas</span>
              <div class="cooper-contraste-item__valores cooper-mono">
                <span class="cooper-dim">${escapeHtml(chave.quadrilhas_recuperadas)}/${escapeHtml(chave.quadrilhas_total)}</span>
                <span class="cooper-seta">→</span>
                <strong class="cooper-cobalto">${escapeHtml(completo.quadrilhas_recuperadas)}/${escapeHtml(completo.quadrilhas_total)}</strong>
              </div>
              <span class="cooper-meta">só chave → chave + traços</span>
            </div>

            <div class="cooper-contraste-item">
              <span class="cooper-contraste-item__label">ARI no conjunto exibido</span>
              <div class="cooper-contraste-item__valores cooper-mono">
                <span class="cooper-dim">${dec(chave.ari)}</span>
                <span class="cooper-seta">→</span>
                <strong class="cooper-cobalto">${dec(completo.ari)}</strong>
              </div>
              <span class="cooper-meta">${ganhoAri >= 0 ? '+' : ''}${dec(ganhoAri)} de ganho com traços</span>
            </div>

            <div class="cooper-contraste-item">
              <span class="cooper-contraste-item__label">Ligações falsas</span>
              <div class="cooper-contraste-item__valores cooper-mono">
                <strong class="${completo.ligacoes_falsas === 0 ? 'cooper-ok' : 'cooper-risco-txt'}">${escapeHtml(completo.ligacoes_falsas)}</strong>
              </div>
              <span class="cooper-meta">pares sem relação unidos por erro</span>
            </div>

            <div class="cooper-contraste-item">
              <span class="cooper-contraste-item__label">Isolados preservados</span>
              <div class="cooper-contraste-item__valores cooper-mono">
                <strong>${escapeHtml(completo.isolados_sozinhos)}/${escapeHtml(completo.isolados_total)}</strong>
              </div>
              <span class="cooper-meta">incluindo relatos com isca de kit</span>
            </div>
          </div>
        </section>

        <section class="cooper-grid-2">
          ${cardModo('Só chave Pix', 'Como se cruza hoje', chave, false)}
          ${cardModo('Chave + traços', 'Cooper completo', completo, true)}
        </section>

        <section class="cooper-card cooper-nota-metodo">
          <h3>Nota metodológica</h3>
          <p>
            Os parâmetros de ligação foram calibrados nos 80% de treino. Os resultados acima se referem ao conjunto exibido
            (dados sintéticos com gabarito gerado por código antes da reescrita).
            Por serem traços controlados, os números são otimistas — o relato real é mais ruidoso e o piloto em banco mede a repetição de infraestrutura em produção.
          </p>
        </section>
      `
    } catch (err) {
      corpo.innerHTML = `
        <div class="cooper-card cooper-erro">
          <strong>Erro ao carregar métricas.</strong>
          <p class="cooper-meta">${escapeHtml(err.message)}</p>
        </div>
      `
    } finally {
      btnAtualizar.disabled = false
    }
  }

  btnAtualizar.addEventListener('click', carregar)
  await carregar()
}
