import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'LuxLearn - Learn Luxembourgish',
        short_name: 'LuxLearn',
        description: 'Learn Luxembourgish vocabulary with flashcards and spaced repetition',
        theme_color: '#58cc02',
        background_color: '#f7f9fb',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            // Pronunciation audio from the LOD dictionary — cache so it works offline.
            urlPattern: /^https:\/\/lod\.lu\/uploads\/.*\.(m4a|ogg)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'lod-audio-cache',
              expiration: { maxEntries: 1000, maxAgeSeconds: 60 * 60 * 24 * 90 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
      }
    })
  ],
  base: process.env.ELECTRON ? './' : '/', // './' for Electron, '/' for web/PWA
  server: {
    // Dev: forward the AI engine's API to the local Python backend (run ./run.sh)
    proxy: {
      // NOTE: temporarily 8010 because another project holds :8000.
      // Revert to 8000 (the ./run.sh default) once that port is free.
      '/api': { target: 'http://localhost:8010', changeOrigin: true },
    },
  },
})
