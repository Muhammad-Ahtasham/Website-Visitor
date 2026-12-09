import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
    },
  },
  // Same path shape as production (/api/...) while FastAPI serves /agencies, /clients, … without /api.
  // Nginx in prod strips /api when proxying; here we strip it to the backend.
  server: {
    allowedHosts: ['pulsr.bullseyeai.ai'],
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, '') || '/',
      },
    },
  },
})
