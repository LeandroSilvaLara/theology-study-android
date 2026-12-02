import type { CapacitorConfig } from '@capacitor/cli';

// Credenciais de assinatura são lidas somente do ambiente local de compilação.
// Nunca grave senhas ou keystores no repositório.
const env = (globalThis as any).process?.env ?? {};
const hasReleaseSigning = Boolean(
  env.ANDROID_KEYSTORE_PATH &&
  env.ANDROID_KEYSTORE_PASSWORD &&
  env.ANDROID_KEY_ALIAS &&
  env.ANDROID_KEY_PASSWORD,
);

const config: CapacitorConfig = {
  appId: 'br.com.planoteologico.app',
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
