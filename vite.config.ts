import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

const page = (p: string) => fileURLToPath(new URL(p, import.meta.url))

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, open: true },
  build: {
    rollupOptions: {
      // the home page plus the case study pages, each built as its own page
      input: {
        main: page('./index.html'),
        bingo: page('./bingo-champion/index.html'),
        klockin: page('./klockin/index.html'),
      },
    },
  },
})
