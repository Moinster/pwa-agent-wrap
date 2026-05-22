import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const agentName = env.VITE_AGENT_DISPLAY_NAME || 'Copilot Agent';
  const themeColor = env.VITE_THEME_PRIMARY || '#0078D4';

  return {
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        includeAssets: ['favicon.svg', 'icons/*.png'],
        manifest: {
          name: agentName,
          short_name: agentName,
          description: `${agentName} — powered by Microsoft Copilot Studio`,
          theme_color: themeColor,
          background_color: '#ffffff',
          display: 'standalone',
          orientation: 'portrait',
          scope: '/',
          start_url: '/',
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
          ]
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          navigateFallback: '/index.html',
          // CRITICAL: do NOT cache Direct Line, login, or API endpoints — they
          // are user-scoped and time-sensitive.
          navigateFallbackDenylist: [/^\/api\//, /^\/\.auth\//],
          runtimeCaching: [
            {
              urlPattern: ({ url }) =>
                url.origin === 'https://directline.botframework.com' ||
                url.origin === 'https://login.microsoftonline.com' ||
                url.hostname.endsWith('.ciamlogin.com') ||
                url.hostname.endsWith('.b2clogin.com') ||
                url.hostname.endsWith('.botframework.com') ||
                url.pathname.startsWith('/api/'),
              handler: 'NetworkOnly'
            },
            {
              // The Microsoft-hosted Web Chat bundle is large and static —
              // cache aggressively so subsequent launches are fast.
              urlPattern: ({ url }) => url.origin === 'https://cdn.botframework.com',
              handler: 'CacheFirst',
              options: {
                cacheName: 'webchat-cdn',
                expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 90 }
              }
            },
            {
              urlPattern: ({ request }) => request.destination === 'image',
              handler: 'CacheFirst',
              options: {
                cacheName: 'images',
                expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 }
              }
            }
          ]
        },
        devOptions: {
          enabled: false
        }
      })
    ],
    server: {
      port: 5173,
      strictPort: true
    },
    build: {
      target: 'es2022',
      sourcemap: true
    }
  };
});
