import type { CapacitorConfig } from '@capacitor/cli';

// NOTA: O aplicativo Android oficial do Plano Teológico 2027 é 100% nativo em Kotlin + Jetpack Compose
// no diretório /android (applicationId: br.com.planoteologico2027, zero WebView/Capacitor).
// Este arquivo permanece apenas como referência histórica desativada.
const env = (globalThis as any).process?.env ?? {};
const hasReleaseSigning = Boolean(
  env.ANDROID_KEYSTORE_PATH &&
  env.ANDROID_KEYSTORE_PASSWORD &&
  env.ANDROID_KEY_ALIAS &&
  env.ANDROID_KEY_PASSWORD,
);

const config: CapacitorConfig = {
  appId: 'br.com.planoteologico2027',
  appName: 'Plano Teológico 2027',
  webDir: 'dist',
  backgroundColor: '#f5f7fa',
  plugins: {
    SystemBars: {
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'LIGHT',
      hidden: false,
    },
  },
  android: {
    allowMixedContent: false,
    ...(hasReleaseSigning ? {
      buildOptions: {
        keystorePath: env.ANDROID_KEYSTORE_PATH,
        keystorePassword: env.ANDROID_KEYSTORE_PASSWORD,
        keystoreAlias: env.ANDROID_KEY_ALIAS,
        keystoreAliasPassword: env.ANDROID_KEY_PASSWORD,
        releaseType: env.ANDROID_RELEASE_TYPE === 'AAB' ? 'AAB' : 'APK',
        signingType: 'apksigner',
      },
    } : {}),
  },
};

export default config;
