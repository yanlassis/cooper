import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Duas páginas: / (landing e telas do P4, JS puro) e /painel (painel do P3, React).
// No dev, /painel/grupo/G-01 etc. servem painel/index.html, como o rewrite da Vercel.
function reescrever(req, _res, next) {
  const [caminho, query] = req.url.split('?')
  if (/^\/painel(\/[^.]*)?$/.test(caminho)) req.url = '/painel/index.html' + (query ? `?${query}` : '')
  next()
}

const rotasDoPainel = {
  name: 'rotas-do-painel',
  configureServer(server) {
    server.middlewares.use(reescrever)
  },
  configurePreviewServer(server) {
    server.middlewares.use(reescrever)
  },
}

export default defineConfig({
  plugins: [react(), rotasDoPainel],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        painel: resolve(__dirname, 'painel/index.html'),
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/grupos': { target: 'http://localhost:8000', changeOrigin: true },
      '/relatos': { target: 'http://localhost:8000', changeOrigin: true },
      '/metricas': { target: 'http://localhost:8000', changeOrigin: true },
      '/saude': { target: 'http://localhost:8000', changeOrigin: true },
    },
  },
})
