/**
 * Adds a launcher entry for every name with every icon of its kind in looks.json (Android).
 *
 * Android has no way to rename an app while it runs. It can only switch between entries
 * that were built in, so the choices are a fixed list. modules/disguise does the switching.
 */
const { withAndroidManifest, withDangerousMod, AndroidConfig } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');
const { kinds } = require('../looks.json');

const icons = kinds.flatMap((kind) => kind.icons);
const DEFAULT = `${kinds[0].names[0].id}_${kinds[0].icons[0].id}`;
const isLauncher = (filter) =>
  filter.category?.some((c) => c.$['android:name'] === 'android.intent.category.LAUNCHER');

const withEntries = (config) =>
  withAndroidManifest(config, (mod) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(mod.modResults);
    // The entries below replace the app's own one, or there would be two icons.
    activity['intent-filter'] = activity['intent-filter'].filter((f) => !isLauncher(f));

    // A test build may talk to a backend on the local network. Real builds must use https.
    if (process.env.EXPO_PUBLIC_API_URL?.trim().startsWith('http://')) {
      application.$['android:usesCleartextTraffic'] = 'true';
    }

    application['activity-alias'] = kinds.flatMap((kind) => kind.names.flatMap((name) => kind.icons.map((icon) => {
      const id = `${name.id}_${icon.id}`;
      return {
        $: {
          'android:name': `${config.android.package}.look.${id}`,
          'android:targetActivity': '.MainActivity',
          'android:enabled': String(id === DEFAULT),
          'android:exported': 'true',
          'android:label': name.label,
          'android:icon': `@mipmap/look_${icon.id}`,
          'android:roundIcon': `@mipmap/look_${icon.id}`,
        },
        'intent-filter': [{
          action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
          category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }],
        }],
      };
    })));
    return mod;
  });

const withIcons = (config) =>
  withDangerousMod(config, ['android', (mod) => {
    const res = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res');
    const write = (file, text) => {
      fs.mkdirSync(path.dirname(path.join(res, file)), { recursive: true });
      fs.writeFileSync(path.join(res, file), text);
    };
    const colors = icons.map((i) => `  <color name="look_${i.id}">${i.background}</color>`).join('\n');
    write('values/looks.xml', `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n${colors}\n</resources>\n`);
    for (const { id } of icons) {
      const source = (name) => fs.readFileSync(path.join(mod.modRequest.projectRoot, 'assets/looks', name));
      write(`drawable-xxxhdpi/look_${id}_front.png`, source(`${id}-front.png`));
      write(`mipmap-xxxhdpi/look_${id}.png`, source(`${id}.png`)); // Android 7 and older
      write(`mipmap-anydpi-v26/look_${id}.xml`, `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <background android:drawable="@color/look_${id}" />
  <foreground android:drawable="@drawable/look_${id}_front" />
</adaptive-icon>
`);
    }
    return mod;
  }]);

module.exports = (config) => withIcons(withEntries(config));
