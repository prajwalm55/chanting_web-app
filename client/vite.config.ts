import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'pwa-192.png', 'pwa-512.png'],
      manifest: {
        name: 'Ramakoti',
        short_name: 'Ramakoti',
        description: 'Sacred chant companion — count with care, sync across devices.',
        theme_color: '#2c1810',
        background_color: '#1a0f08',
        display: 'standalone',
        start_url: '/app/home',
        icons: [
          {
            src: '/pwa-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/pwa-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
      workbox: {
        // Avoid terser/minify flakiness in some Node environments
        mode: 'development',
        navigateFallback: '/index.html',
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      },
    }),
  ],
  resolve: {
    alias: {
      // client/ → ../packages/shared (NOT ../../ which escapes the repo)
      '@ramakoti/shared': fileURLToPath(
        new URL('../packages/shared/src/index.ts', import.meta.url)
      ),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/auth': 'http://localhost:4000',
      '/me': 'http://localhost:4000',
      '/sync': 'http://localhost:4000',
      '/account': 'http://localhost:4000',
      '/health': 'http://localhost:4000',
    },
  },
});
