import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' lets the built site run from any host or sub-folder (Netlify, Vercel,
// Cloudflare Pages, GitHub Pages) without extra configuration.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    chunkSizeWarningLimit: 900,
  },
})
