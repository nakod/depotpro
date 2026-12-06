import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';

// En dev, /api est relayé vers l'API Symfony (VITE_API_PROXY) : même origine
// pour le navigateur, pas de CORS à régler (modèle auto-moto).
// VITE_BASE : déploiement dans un sous-dossier (modèle qoutur).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const base = env.VITE_BASE || '/';
  const proxy = (env.VITE_API_PROXY || 'http://localhost/depotpro/backend/public').replace(/\/$/, '');
  const proxyUrl = new URL(proxy);

  return {
    base,
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: 5180,
      proxy: {
        '/api': {
          target: proxyUrl.origin,
          changeOrigin: true,
          rewrite: (path) => `${proxyUrl.pathname.replace(/\/$/, '')}${path}`,
        },
        // API servie dans un sous-dossier (WampServer) : ses IRI JSON-LD portent ce
        // préfixe (/depotpro/backend/public/api/...) et doivent aussi être relayées.
        ...(proxyUrl.pathname.replace(/\/$/, '')
          ? { [`${proxyUrl.pathname.replace(/\/$/, '')}/api`]: { target: proxyUrl.origin, changeOrigin: true } }
          : {}),
      },
    },
    plugins: [
      react(),
      VitePWA({
        registerType: 'prompt',
        includeAssets: ['icons/icon.svg'],
        manifest: {
          name: 'DépôtPro',
          short_name: 'DépôtPro',
          description: 'Gestion du dépôt de boissons : ventes, casiers, emballages, caisse',
          lang: 'fr',
          start_url: base,
          scope: base,
          display: 'standalone',
          background_color: '#10231C',
          theme_color: '#0F7B5F',
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // L'application est mise en cache ; l'API JAMAIS par le service worker :
          // les données hors ligne passent par IndexedDB (src/offline).
          navigateFallback: `${base}index.html`,
          navigateFallbackDenylist: [/\/api\//, /\/maintenance\.html$/, /\/erreur\.html$/],
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: { cacheName: 'polices', expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 } },
            },
          ],
        },
      }),
    ],
    build: {
      rollupOptions: {
        output: {
          // Bibliothèques à part : elles restent en cache d'une version à l'autre.
          manualChunks: {
            react: ['react', 'react-dom', 'react-router'],
            query: ['@tanstack/react-query', '@tanstack/react-query-persist-client', '@tanstack/query-async-storage-persister', 'idb-keyval'],
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['src/test-setup.ts'],
    },
  };
});
