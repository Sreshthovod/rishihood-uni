import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    tailwindcss(),
    react(),
    // Offline website (docs/OFFLINE_SYNC.md). Registered in src/services/pwa.ts, website only.
    VitePWA({
      registerType: 'prompt', // a new version waits for the caregiver; never reloads during a patient session
      injectRegister: false,
      manifest: {
        name: 'SNEHA – Cognitive Care',
        short_name: 'SNEHA',
        description: 'Memory activities and caregiver support',
        theme_color: '#f59e0b',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        icons: [{ src: '/sneha-logo.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }]
      },
      workbox: {
        // The app, styles, fonts, logo and recorded voice prompts work offline.
        globPatterns: ['**/*.{js,css,html,woff2,mp3}'], // plus the manifest and icon, added by the plugin
        globIgnores: ['videos/**'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/$/, /^\/landing-v2\.html$/],
        runtimeCaching: [
          // Patient data and AI calls are never cached by the service worker.
          { urlPattern: ({ url }) => url.pathname.startsWith('/api/'), handler: 'NetworkOnly' },
          // Theme videos (large; range requests) and remote videos need the network.
          { urlPattern: ({ url }) => url.pathname.startsWith('/videos/') || url.hostname === 'assets.mixkit.co', handler: 'NetworkOnly' },
          // Built-in internet pictures are kept after first view.
          {
            urlPattern: ({ url }) => url.hostname === 'images.unsplash.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'sneha-pictures',
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
      }
    })
  ],
  server: {
    port: 5173,
    host: true
  }
});
