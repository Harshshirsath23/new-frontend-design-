/// <reference types="vite/client" />

import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'

function fromConfigRoot(relativePath: string) {
  const pathname = new URL(relativePath, import.meta.url).pathname
  const decoded = decodeURIComponent(pathname)
  return /^[A-Za-z]:/.test(decoded.slice(1)) ? decoded.slice(1) : decoded
}

function figmaAssetResolver() {
  return {
    name: 'figma-asset-resolver',
    resolveId(id: string) {
      if (id.startsWith('figma:asset/')) {
        const filename = id.replace('figma:asset/', '')
        return fromConfigRoot(`./src/assets/${filename}`)
      }
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backendTarget = env.VITE_API_PROXY_TARGET || env.VITE_API_BASE_URL
  const defaultTenantHost = (() => {
    try {
      return new URL(backendTarget).host
    } catch {
      return 'acme.localhost:8000'
    }
  })()
  const tenantHost = env.VITE_TENANT_HOST || defaultTenantHost
  const tenantSchema = (env.VITE_TENANT_SCHEMA || '').trim().toLowerCase()

  return {
    plugins: [
      figmaAssetResolver(),
      // The React and Tailwind plugins are both required for Make, even if
      // Tailwind is not being actively used - do not remove them.
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: {
        '@': fromConfigRoot('./src'),
        '@components': fromConfigRoot('./src/components'),
        '@pages': fromConfigRoot('./src/pages'),
        '@hooks': fromConfigRoot('./src/hooks'),
        '@store': fromConfigRoot('./src/store'),
        '@types': fromConfigRoot('./src/types'),
        '@api': fromConfigRoot('./src/api'),
        '@utils': fromConfigRoot('./src/lib'),
        '@assets': fromConfigRoot('./src/assets'),
      },
    },
    server: {
      proxy: {
        '/api': {
          target: backendTarget,
          changeOrigin: true,
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq) => {
              proxyReq.setHeader('Host', tenantHost)
            })
          },
        },
        '/media': {
          target: backendTarget,
          changeOrigin: true,
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq) => {
              proxyReq.setHeader('Host', tenantHost)
              if (tenantSchema) {
                proxyReq.setHeader('X-Tenant-Schema', tenantSchema)
              }
            })
          },
        },
      },
    },
    // File types to support raw imports. Never add .css, .tsx, or .ts files to this.
    assetsInclude: ['**/*.svg', '**/*.csv', '**/*.riv'],
  }
})
