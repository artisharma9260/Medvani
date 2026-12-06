import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves project sites from /<repo-name>/, so the deploy
// workflow sets VITE_BASE. Locally and in Docker the base is '/'.
const base = process.env.VITE_BASE || '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'MedVani Emergency Assistant',
        short_name: 'MedVani',
        description: 'Offline-first emergency first-aid guidance and medicine label support',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#f8fafc',
        theme_color: '#0f172a',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Cache the whole app AND the OCR engine files so every module works offline.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,gz,woff2,json}'],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
        // the optional wound-photo model and ONNX Runtime (about 30 MB) are cached the first time they are used
        globIgnores: ['**/ort/**', '**/model/wound_photo.onnx'],
        runtimeCaching: [{
          urlPattern: ({ url }) => /\/(ort\/|model\/wound_photo)/.test(url.pathname),
          handler: 'CacheFirst',
          options: { cacheName: 'wound-photo-model', cacheableResponse: { statuses: [200] } },
        }],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
