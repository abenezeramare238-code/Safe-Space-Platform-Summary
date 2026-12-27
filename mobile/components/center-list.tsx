import { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { callNumber } from '@/components/help';
import { Button, Icon, Note } from '@/components/ui';
import type { Center } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { findPlace } from '@/lib/emergency';
import { kilometres } from '@/lib/distance';
import { radius, themed, useTheme } from '@/lib/theme';

/** By coordinates when the admin gave them, otherwise by name. Her own place is not in the link. */
function showTheWay(c: Center) {
  const url = c.latitude !== null && c.longitude !== null
    ? `https://www.google.com/maps/dir/?api=1&destination=${c.latitude},${c.longitude}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.name}, ${c.address}`)}`;
  void Linking.openURL(url).catch(() => undefined);
}

/** The One Stop Centers, nearest first when every distance is known, otherwise those she can call first. The distance is worked out on the phone. */
export function CenterList({ brief = false }: { brief?: boolean }) {
  const { t, language, centers } = useApp();
  const styles = useStyles();
  const { color } = useTheme();
  const [place, setPlace] = useState<{ latitude: number; longitude: number } | null>(null);
  useEffect(() => {
    let here = true;
    void findPlace().then((found) => { if (here) setPlace(found); });
    return () => { here = false; };
  }, []);

  const rows = centers.map((c) => ({
    c, away: place && c.latitude !== null && c.longitude !== null ? kilometres(place, { latitude: c.latitude, longitude: c.longitude }) : null,
  }));
  const compared = rows.length > 1 && rows.every((r) => r.away !== null);
  rows.sort((a, b) => (compared ? a.away! - b.away! : Number(!a.c.phone) - Number(!b.c.phone)));

  return (
    <View style={{ gap: 14 }}>
      {rows.slice(0, brief ? 2 : undefined).map(({ c, away }, i) => {
        const own = <K extends 'name' | 'address' | 'note'>(key: K) => (language === 'en' ? c[key] : c[`${key}_am`] ?? c[key]);
        const name = own('name')!;
        return (
          <View key={c.id} style={styles.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={styles.icon}><Icon name="hospital-building" size={28} color={color.onFoam} /></View>
              <View style={{ flex: 1 }}>
                <Text accessibilityRole="header" style={styles.name}>{name}</Text>
                <Text style={styles.address}>{own('address')}</Text>
              </View>
            </View>
            {away !== null && (
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <Icon name="map-marker" size={20} color={color.brand} />
                <Text style={styles.away}>{away < 10 ? away.toFixed(1) : Math.round(away)} {t.kmAway}</Text>
                {compared && i === 0 && <Text style={styles.closest}>{t.closest}</Text>}
              </View>
            )}
            {c.phone && <Text selectable style={styles.away}>{c.phone}</Text>}
            {!brief && own('note') && <Note>{own('note')}</Note>}
            {!brief && !c.phone && <Note>{t.noPhoneYet}</Note>}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {c.phone && <Button small style={{ flexGrow: 1, flexBasis: 100 }} icon="phone" label={t.call} onPress={() => callNumber(c.phone!)} />}
              <Button small style={{ flexGrow: 1, flexBasis: 176 }} kind="soft" icon="directions" label={t.showWay} onPress={() => showTheWay(c)} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const useStyles = themed((color) => ({
  card: { gap: 12, padding: 16, borderRadius: radius, borderWidth: 2, borderColor: color.line, backgroundColor: color.card },
  icon: { width: 54, height: 54, borderRadius: 27, backgroundColor: color.foam, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 19, lineHeight: 27, fontWeight: '700', color: color.text },
  address: { fontSize: 16, lineHeight: 23, color: color.soft },
  away: { fontSize: 17, lineHeight: 24, fontWeight: '700', color: color.text },
  closest: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: color.onFoam, backgroundColor: color.foam, borderRadius: 9, overflow: 'hidden', paddingHorizontal: 9, paddingVertical: 3 },
}));
