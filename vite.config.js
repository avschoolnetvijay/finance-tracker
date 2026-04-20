import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg'],
      workbox: {
        maximumFileSizeToCacheInBytes: 4000000
      },
      manifest: {
        name: 'Vijay Advance Statement',
        short_name: 'Vijay Statement',
        description: 'Manage advances and claims easily',
        theme_color: '#0f172a',
        background_color: '#0f172a',
        display: 'standalone',
        icons: [
          {
            src: 'account-logo.svg',
            sizes: '192x192',
            type: 'image/svg+xml'
          },
          {
            src: 'account-logo.svg',
            sizes: '512x512',
            type: 'image/svg+xml'
          },
          {
            src: 'account-logo.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ],
})
