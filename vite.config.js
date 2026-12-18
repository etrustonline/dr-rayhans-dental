import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Clean URLs (/admin, /book) need the site served from the domain root, plus the
// SPA fallback in public/_redirects so a refresh on /admin still loads the app.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/',
  build: {
    chunkSizeWarningLimit: 900,
  },
})
