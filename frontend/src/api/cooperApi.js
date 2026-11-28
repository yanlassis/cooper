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
  try {
    const data = await fetchJsonComTimeout(`${API_BASE}/relatos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texto }),
    })
    return { data, origem: 'api' }
  } catch (err) {
    console.warn('[Cooper] API indisponível para POST /relatos, usando mock:', err.message)
    const data = await fetchJsonComTimeout('/mock/relato_novo.json')
    return { data, origem: 'mock', erroApi: err.message }
  }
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

export async function verificarSaude() {
  try {
    return await fetchJsonComTimeout(`${API_BASE}/saude`, {}, 3000)
  } catch {
    return null
  }
}
