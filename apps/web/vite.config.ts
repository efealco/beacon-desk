/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { serviceWorkerPlugin } from './build/service-worker-plugin.ts'
import { spaFallbackPlugin } from './build/spa-fallback-plugin.ts'

/**
 * VITE_API_MODE=browser (default): the API runs in a service worker (GitHub Pages demo).
 * VITE_API_MODE=server: /api is proxied to the Node server (`npm run dev:server`).
 */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiMode = env.VITE_API_MODE ?? 'browser'

  return {
    base: env.VITE_BASE ?? '/',
    plugins: [react(), tailwindcss(), serviceWorkerPlugin(), spaFallbackPlugin()],
    define: { 'import.meta.env.VITE_API_MODE': JSON.stringify(apiMode) },
    // The bundle budget script reads the manifest to tell static imports from lazy routes.
    build: { manifest: true },
    server: {
      port: 5173,
      proxy:
        apiMode === 'server'
          ? {
              '/api': {
                target: env.VITE_API_PROXY_TARGET ?? 'http://localhost:8787',
                changeOrigin: true,
              },
            }
          : undefined,
    },
    test: {
      name: 'web',
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
      setupFiles: ['src/test-setup.ts'],
    },
  }
})
