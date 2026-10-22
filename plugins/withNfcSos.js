// Tag taps (nikao://sos) open the app. Expo's `intentFilters` forces an
// "android.intent.action." prefix, which breaks android.nfc.action.NDEF_DISCOVERED.
const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

module.exports = (config) =>
  withAndroidManifest(config, (cfg) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(cfg.modResults);
    activity['intent-filter'] = [
      ...(activity['intent-filter'] ?? []),
      {
        action: [{ $: { 'android:name': 'android.nfc.action.NDEF_DISCOVERED' } }],
        category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
        data: [{ $: { 'android:scheme': 'nikao', 'android:host': 'sos' } }],
      },
    ];
    return cfg;
  });
