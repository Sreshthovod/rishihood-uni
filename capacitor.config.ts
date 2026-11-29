import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.sneha.cognitivecare',
  appName: 'SNEHA Cognitive Care',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
