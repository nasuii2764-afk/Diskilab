import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'net.diski.app',
  appName: 'Diski',
  webDir: 'dist',
  backgroundColor: '#f6faf3',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
