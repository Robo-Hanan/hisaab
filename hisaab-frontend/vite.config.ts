import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Forward receipt-extraction calls to the backend that holds the Gemini
    // key server-side (PRD NFR 7.4 — the key must never reach the browser).
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
