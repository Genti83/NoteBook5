import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.notebook3.app',
  appName: 'NoteBook 3',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  android: {
    captureInput: false
  }
};

export default config;
