import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Relative, because GitHub Pages serves the page from a folder with the name of the repo
  base: './',
  plugins: [react(), tailwindcss()],
})
