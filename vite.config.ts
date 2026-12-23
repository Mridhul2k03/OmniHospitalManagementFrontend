import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv } from "vite"

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  // Development-only proxy targets (never embedded in production static dist/ output)
  const backendTarget = env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'
  const wsTarget = env.VITE_WS_TARGET || 'ws://127.0.0.1:8000'

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/recharts') || id.includes('node_modules/d3-')) {
              return 'vendor-charts'
            }
            if (
              id.includes('node_modules/@tanstack/react-query') ||
              id.includes('node_modules/axios') ||
              id.includes('node_modules/zustand')
            ) {
              return 'vendor-query'
            }
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/react-router')
            ) {
              return 'vendor-react'
            }
          },
        },
      },
    },
    server: {
      allowedHosts: true,
      proxy: {
        '/api': {
          target: backendTarget,
          changeOrigin: true,
          secure: mode === 'production',
        },
        '/ws': {
          target: wsTarget,
          ws: true,
          changeOrigin: true,
          secure: mode === 'production',
        },
      },
    },
  }
})
