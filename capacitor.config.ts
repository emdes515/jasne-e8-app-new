// capacitor.config.ts
// Konfiguracja natywnego wrappera Capacitor (iOS / Android) dla aplikacji JASNE E8.
// Czysty obiekt TypeScript bez wymagania `@capacitor/cli` w czasie buildu.

const config = {
  appId: 'pl.jasnee8.app',
  appName: 'JASNE E8',
  webDir: 'out',
  backgroundColor: '#080C16',
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
    cleartext: false,
  },
  ios: {
    contentInset: 'automatic',
    backgroundColor: '#080C16',
  },
  android: {
    backgroundColor: '#080C16',
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1800,
      launchAutoHide: true,
      backgroundColor: '#080C16',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#080C16',
      overlaysWebView: false,
    },
    Keyboard: {
      resize: 'body',
      style: 'DARK',
      resizeOnFullScreen: true,
    },
  },
} as const;

export default config;
