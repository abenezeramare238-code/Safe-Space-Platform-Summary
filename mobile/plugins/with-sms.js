/** SEND_SMS would otherwise hide the app from tablets and other devices without a phone. */
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = (config) =>
  withAndroidManifest(config, (mod) => {
    const { manifest } = mod.modResults;
    const name = 'android.hardware.telephony';
    manifest['uses-feature'] = (manifest['uses-feature'] ?? []).filter((f) => f.$['android:name'] !== name);
    manifest['uses-feature'].push({ $: { 'android:name': name, 'android:required': 'false' } });
    return mod;
  });
