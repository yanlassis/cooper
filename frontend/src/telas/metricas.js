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
        <span>${pct(valor)}</span>
      </div>
      <div class="cooper-metrica-barra__trilho">
        <div class="cooper-metrica-barra__fill ${destaque ? 'is-cobalto' : 'is-tinta'}" style="width: ${largura}%"></div>
      </div>
    </div>
  `
}

function painelModo(titulo, subtitulo, dados, destaque = false) {
  const falsasZero = Number(dados.ligacoes_falsas) === 0
  const tagFalsas = falsasZero
    ? `<span class="cooper-tag cooper-tag--ok">0 ligações falsas</span>`
    : `<span class="cooper-tag cooper-tag--risco">${escapeHtml(dados.ligacoes_falsas)} ligações falsas</span>`

  return `
    <article class="cooper-painel">
      <div class="cooper-painel__topo">
        <div>
          <span class="cooper-label-muted">${subtitulo}</span>
          <h3>${titulo}</h3>
        </div>
        ${tagFalsas}
      </div>

      <div class="cooper-painel__corpo">
        <table class="cooper-tabela cooper-tabela--metricas">
          <tbody>
            <tr>
              <th>Quadrilhas recuperadas</th>
              <td class="${destaque ? 'cooper-cobalto' : ''}">${escapeHtml(dados.quadrilhas_recuperadas)}/${escapeHtml(dados.quadrilhas_total)}</td>
            </tr>
            <tr>
              <th>ARI (Adjusted Rand Index)</th>
              <td class="${destaque ? 'cooper-cobalto' : ''}">${dec(dados.ari)}</td>
            </tr>
            <tr>
              <th>Isolados preservados</th>
              <td>${escapeHtml(dados.isolados_sozinhos)}/${escapeHtml(dados.isolados_total)}</td>
            </tr>
          </tbody>
        </table>

        <div class="cooper-barras">
          ${barra('Precisão (pares)', dados.precisao, destaque)}
          ${barra('Revocação (pares)', dados.revocacao, destaque)}
          ${barra('F1 (pares)', dados.f1, destaque)}
        </div>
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
          <h1 class="cooper-headline">Só chave Pix × Chave + traços</h1>
          <p class="cooper-body cooper-subtitulo">
            Comparação lado a lado nos 20% de teste mantidos fora da calibração.
          </p>
        </div>
        <button type="button" class="cooper-link" id="cooper-recarregar-metricas">
          Atualizar métricas
        </button>
      </header>

      <div id="cooper-metricas-corpo">
        <div class="cooper-painel cooper-loading">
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
      const fonteTexto = `${data.n_relatos} relatos de ${data.conjunto}, dados sintéticos${origem === 'mock' ? ' · mock offline' : ''}`

      corpo.innerHTML = `
        <section class="cooper-tiles">
          <div class="cooper-tile cooper-tile--lead">
            <span class="cooper-tile__label">Quadrilhas recuperadas · Chave + traços</span>
            <strong class="cooper-display">${escapeHtml(completo.quadrilhas_recuperadas)}/${escapeHtml(completo.quadrilhas_total)}</strong>
            <span class="cooper-tile__legenda">${escapeHtml(fonteTexto)}</span>
          </div>

          <div class="cooper-tile cooper-tile--strong">
            <span class="cooper-tile__label">Só chave Pix (linha de base)</span>
            <strong class="cooper-display">${escapeHtml(chave.quadrilhas_recuperadas)}/${escapeHtml(chave.quadrilhas_total)}</strong>
            <span class="cooper-tile__legenda">ARI ${dec(chave.ari)} → ${dec(completo.ari)} (${ganhoAri >= 0 ? '+' : ''}${dec(ganhoAri)})</span>
          </div>

          <div class="cooper-tile">
            <span class="cooper-tile__label">Ligações falsas</span>
            <strong class="cooper-display">${escapeHtml(completo.ligacoes_falsas)}</strong>
            <span class="cooper-tile__legenda">Pares sem relação unidos por erro</span>
          </div>

          <div class="cooper-tile">
            <span class="cooper-tile__label">Isolados preservados</span>
            <strong class="cooper-display">${escapeHtml(completo.isolados_sozinhos)}/${escapeHtml(completo.isolados_total)}</strong>
            <span class="cooper-tile__legenda">Incluindo iscas de nome e frase</span>
          </div>
        </section>

        <section class="cooper-grid-2">
          ${painelModo('Só chave Pix', 'Como se cruza hoje', chave, false)}
          ${painelModo('Chave + traços', 'Cooper completo', completo, true)}
        </section>

        <section class="cooper-nota-metodo">
          <h3>Nota metodológica</h3>
          <p class="cooper-small">
            Os parâmetros de ligação foram calibrados exclusivamente nos 80% de treino e avaliados nestes
            ${escapeHtml(data.n_relatos)} relatos de ${escapeHtml(data.conjunto)} (dados sintéticos com gabarito gerado por código antes da reescrita).
            Os números são otimistas por virem de traços controlados; o piloto em banco mede a repetição de infraestrutura em relatos reais.
          </p>
        </section>
      `
    } catch (err) {
      corpo.innerHTML = `
        <div class="cooper-painel cooper-erro">
          <strong>Erro ao carregar métricas.</strong>
          <p class="cooper-label-muted">${escapeHtml(err.message)}</p>
        </div>
      `
    } finally {
      btnAtualizar.disabled = false
    }
  }

  btnAtualizar.addEventListener('click', carregar)
  await carregar()
}
