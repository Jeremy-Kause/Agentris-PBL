import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite'

// realpathSync.native menyeragamkan huruf drive di Windows (d:\ vs D:\). Tanpa ini, alias '@'
// dianggap di luar root saat dev server dijalankan dari terminal ber-path huruf kecil,
// sehingga React termuat dua kali dan halaman kosong ("Invalid hook call").
const __dirname = fs.realpathSync.native(path.dirname(fileURLToPath(import.meta.url)))

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
