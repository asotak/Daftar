import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.asotak.daftar',
  appName: 'Daftar',
  webDir: 'mobile/www',
  android: {
    allowMixedContent: false
  }
};

export default config;
