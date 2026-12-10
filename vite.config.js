import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// The API runs separately (see backend/README.md). In development, /api is proxied so the
// browser sees one origin and the refresh cookie (path /api/v1/auth, SameSite=Strict) works.
// Proxied requests are same-origin from the browser's point of view, so the Origin header is
// dropped: the API's CORS allow-list then never blocks local dev, whatever port Vite runs on.
const apiProxy = {
  '/api': {
    target: 'http://localhost:4000',
    changeOrigin: true,
    configure: (proxy) => {
      proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin'))
    },
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Fail loudly instead of silently starting a second copy on 5174.
  server: { port: 5173, strictPort: true, proxy: apiProxy },
  preview: { port: 4173, strictPort: true, proxy: apiProxy },
})
