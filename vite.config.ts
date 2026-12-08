import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const candidateKey = (process.env.VITE_SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_ANON_KEY ?? '').trim();

  if (
    candidateKey.toLowerCase().includes('sb_secret_') ||
    candidateKey.toLowerCase().includes('service_role')
  ) {
    throw new Error('VITE_SUPABASE_ANON_KEY cannot contain sb_secret_ or service_role keys.');
  }

  return {
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg'],
        manifest: {
          id: '/',
          name: 'Plano Teológico 2027',
          short_name: 'Teológico',
          description: 'Plano anual de estudos bíblicos, teologia e pregação expositiva.',
          theme_color: '#0F2034',
          background_color: '#F8F6F0',
          display: 'standalone',
          orientation: 'portrait-primary',
          scope: '/',
          start_url: '/',
          icons: [
            { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }
          ]
        },
        workbox: {
          cacheId: 'plano-teologico-v4-5-2-sync-recovery',
          cleanupOutdatedCaches: true,
          skipWaiting: true,
          clientsClaim: true,
          globPatterns: ['**/*.{js,css,html,svg,json,woff2}'],
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [/^\/auth\//, /^\/api\//, /^\/rest\//],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024
        }
      })
    ],
    server: {
      port: 3000,
      host: '0.0.0.0',
      allowedHosts: true,
      hmr: process.env.DISABLE_HMR !== 'true',
    },
    preview: {
      port: 3000,
      host: '0.0.0.0',
      allowedHosts: true,
    },
    resolve: { alias: { '@': '/src' } }
  };
});
