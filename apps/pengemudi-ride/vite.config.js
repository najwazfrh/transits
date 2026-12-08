import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

// Folder aplikasi ini & folder utama proyek
const root = fileURLToPath(new URL('.', import.meta.url))
const repo = fileURLToPath(new URL('../..', import.meta.url))

export default defineConfig({
  root,
  envDir: repo, // file .env dibaca dari folder utama
  server: { port: 5174, strictPort: true, host: true, fs: { allow: [repo] } },
  preview: { port: 6174 },
  build: { outDir: 'dist', emptyOutDir: true }
})
