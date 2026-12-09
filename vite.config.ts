import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

const base = '/relevamiento_supermercados/';

export default defineConfig({
  base,
  plugins: [
    preact(),
    VitePWA({
      // 'prompt' with no prompt shown: a new worker waits and takes over on the next open.
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        name: 'Relevamiento',
        short_name: 'Relevamiento',
        lang: 'es-AR',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#2e3440',
        background_color: '#2e3440',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff,woff2,png,svg,webmanifest}'],
        clientsClaim: false,
        skipWaiting: false,
        navigateFallback: `${base}index.html`,
      },
    }),
  ],
});
