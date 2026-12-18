import process from 'node:process'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite'

// realpathSync.native menyeragamkan huruf drive di Windows (d:\ vs D:\). Tanpa ini, alias '@'
// dianggap di luar root saat dev server dijalankan dari terminal ber-path huruf kecil,
// sehingga React termuat dua kali dan halaman kosong ("Invalid hook call").
const __dirname = fs.realpathSync.native(path.dirname(fileURLToPath(import.meta.url)))

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    proxy: loadEnv(mode, process.cwd()).VITE_STREAMLIT_SAME_ORIGIN === 'true' ? {
      '/streamlit/': {
        target: 'http://127.0.0.1:8515',
        ws: true,
        configure(proxy) {
          const omitSession = (request) => {
            request.removeHeader('cookie')
            request.removeHeader('authorization')
          }
          proxy.on('proxyReq', omitSession)
          proxy.on('proxyReqWs', omitSession)
        },
      },
    } : {},
  },
  plugins: [
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
}))
