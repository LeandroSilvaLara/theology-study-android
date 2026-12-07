import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const PLACEHOLDER_MARKERS = [
  'seu-projeto',
  'seu_projeto',
  'sua-chave',
  'sua_chave',
  'your-project',
  'your-anon-key',
  'cole_seu',
  'placeholder',
  'example.supabase.co',
];

function isPlaceholder(value?: string): boolean {
  const lower = (value ?? '').trim().toLowerCase();
  if (!lower) return true;
  return PLACEHOLDER_MARKERS.some((marker) => lower.includes(marker));
}

function parseDotEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) return {};
  const result: Record<string, string> = {};
  for (const rawLine of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

function resolvePublicEnv(name: string, fileEnv: Record<string, string>): string {
  const fromProcess = (process.env[name] ?? '').trim();
  if (fromProcess && !isPlaceholder(fromProcess)) {
    return fromProcess;
  }
  const fromFile = (fileEnv[name] ?? '').trim();
  if (fromFile && !isPlaceholder(fromFile)) {
    return fromFile;
  }
  return '';
}

const localDotEnv = {
  ...parseDotEnvFile(path.resolve(process.cwd(), '.env')),
  ...parseDotEnvFile(path.resolve(process.cwd(), '.env.local')),
};

const resolvedSupabaseUrl = resolvePublicEnv('VITE_SUPABASE_URL', localDotEnv);
const resolvedSupabaseAnonKey = resolvePublicEnv('VITE_SUPABASE_ANON_KEY', localDotEnv);
const resolvedGoogleWebClientId = resolvePublicEnv('VITE_GOOGLE_WEB_CLIENT_ID', localDotEnv);

if (
  resolvedSupabaseAnonKey.toLowerCase().includes('sb_secret_') ||
  resolvedSupabaseAnonKey.toLowerCase().includes('service_role')
) {
  throw new Error('VITE_SUPABASE_ANON_KEY cannot contain sb_secret_ or service_role keys.');
}

export default defineConfig({
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(resolvedSupabaseUrl),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(resolvedSupabaseAnonKey),
    'import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID': JSON.stringify(resolvedGoogleWebClientId),
  },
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
        cacheId: 'plano-teologico-v4-3-homolog',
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
});
