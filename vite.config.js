import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Clean URLs (/admin, /book) need the site served from the domain root, plus the
// SPA fallback in public/_redirects so a refresh on /admin still loads the app.
export default defineConfig({
  plugins: [react()],
  base: '/',
  build: {
    chunkSizeWarningLimit: 900,
  },
})
