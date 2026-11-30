import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // GitHub Pages serves a project site from /<repo>/, so the built asset URLs
  // need that prefix. Local dev and any root-hosted deploy leave it as '/'.
  base: process.env.VITE_BASE ?? '/',
  plugins: [react(), tailwindcss()],
})
