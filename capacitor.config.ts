import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.atmosferapro.meteo',
  appName: 'AtmósferaPro',
  webDir: 'dist',
  server: {
    url: 'https://darwindiaz328-ai.github.io/AtmosferaPro/',
    androidScheme: 'https',
    errorPath: 'offline.html',
    allowNavigation: ['darwindiaz328-ai.github.io'],
  },
  plugins: {
    StatusBar: {
      backgroundColor: '#060d1a',
      style: 'DARK',
      overlaysWebView: false,
    },
    SplashScreen: {
      backgroundColor: '#060d1a',
      launchAutoHide: true,
      launchShowDuration: 900,
      showSpinner: false,
    },
  },
};

export default config;
