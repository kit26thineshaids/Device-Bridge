const config = {
  appId: "com.devicebridge.app",
  appName: "Device Bridge",
  webDir: "capacitor-web",
  server: {
    url: "https://device-bridge-tau.vercel.app",
    cleartext: false,
    androidScheme: "https",
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    backgroundColor: "#020805",
  },
};

export default config;
