const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')

async function fetchJsonComTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, { ...options, signal: controller.signal })
    if (!res.ok) {
      const detalhe = await res.text().catch(() => '')
      throw new Error(`HTTP ${res.status}${detalhe ? `: ${detalhe}` : ''}`)
    }
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

export async function enviarRelato(texto) {
  const data = await fetchJsonComTimeout(`${API_BASE}/relatos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texto }),
  })
  return { data, origem: 'api' }
}

export async function buscarMetricas() {
  try {
    const data = await fetchJsonComTimeout(`${API_BASE}/metricas`)
    return { data, origem: 'api' }
  } catch (err) {
    console.warn('[Cooper] API indisponível para GET /metricas, usando mock:', err.message)
    const data = await fetchJsonComTimeout('/mock/metricas.json')
    return { data, origem: 'mock', erroApi: err.message }
  }
}

export async function buscarGrupos(modo = 'completo') {
  try {
    const data = await fetchJsonComTimeout(`${API_BASE}/grupos?modo=${encodeURIComponent(modo)}`)
    return { data, origem: 'api' }
  } catch (err) {
    console.warn('[Cooper] API indisponível para GET /grupos, usando mock:', err.message)
    const data = await fetchJsonComTimeout(`/mock/grupos_${modo === 'chave' ? 'chave' : 'completo'}.json`)
    return { data, origem: 'mock', erroApi: err.message }
  }
}

export async function buscarDetalheGrupo(grupoId) {
  const data = await fetchJsonComTimeout(`${API_BASE}/grupos/${encodeURIComponent(grupoId)}`)
  return { data, origem: 'api' }
}

export async function verificarSaude() {
  try {
    return await fetchJsonComTimeout(`${API_BASE}/saude`, {}, 3000)
  } catch {
    return null
  }
}
