import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useEmergency } from '@/components/help';
import { Icon, Screen, type IconName } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { color, radius } from '@/lib/theme';

function Tile({ icon, title, sub, href }: { icon: IconName; title: string; sub: string; href: Href }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${sub}`} onPress={() => router.push(href)} style={({ pressed }) => [styles.tile, pressed && { backgroundColor: color.lavender }]}>
      <View style={styles.tileIcon}><Icon name={icon} size={30} color={color.rose} /></View>
      <View style={{ flex: 1 }}>
        <Text style={styles.tileTitle}>{title}</Text>
        <Text style={styles.tileSub}>{sub}</Text>
      </View>
      <Icon name="chevron-right" size={28} color={color.soft} />
    </Pressable>
  );
}

export default function Home() {
  const { t } = useApp();
  const emergency = useEmergency();
  return (
    <Screen back={false} cover={emergency.cover}>
      <View style={styles.hello}>
        <Svg style={styles.wave} width="100%" height={90} viewBox="0 30 400 100" preserveAspectRatio="none">
          <Path d="M0 78 C70 40 140 112 220 78 S350 40 400 72 V130 H0 Z" fill="#E3D0EC" />
          <Path d="M0 104 C90 74 160 128 250 100 S360 84 400 98 V130 H0 Z" fill="#F3C9D8" />
        </Svg>
        <Text accessibilityRole="header" style={styles.helloTitle}>{t.homeTitle}</Text>
        <Text style={styles.helloSub}>{t.homeBody}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`${t.emergency}. ${t.emergencySub}`} onPress={emergency.ask} style={({ pressed }) => [styles.emergency, pressed && { backgroundColor: '#9C0F14' }]}>
        <Icon name="alert" size={52} color={color.white} />
        <Text style={styles.emergencyTitle}>{t.emergency}</Text>
        <Text style={styles.emergencySub}>{t.emergencySub}</Text>
      </Pressable>
      <Tile icon="message-text-outline" title={t.advisor} sub={t.advisorSub} href="/advisor" />
      <Tile icon="phone-outline" title={t.contact} sub={t.contactSub} href="/contact" />
      <Tile icon="folder-heart-outline" title={t.myCase} sub={t.myCaseSub} href="/my-case" />
      <Pressable accessibilityRole="button" accessibilityLabel={t.settings} onPress={() => router.push('/settings')} style={styles.settings}>
        <Icon name="cog-outline" size={24} color={color.plum} />
        <Text style={styles.settingsText}>{t.settings}</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hello: { borderRadius: radius, overflow: 'hidden', backgroundColor: color.lavender, padding: 20, paddingBottom: 60 },
  wave: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  helloTitle: { fontSize: 26, lineHeight: 36, fontWeight: '700', color: color.plumDark },
  helloSub: { fontSize: 18, lineHeight: 26, color: color.text },
  emergency: { minHeight: 176, borderRadius: 28, backgroundColor: color.red, alignItems: 'center', justifyContent: 'center', padding: 18, gap: 4 },
  emergencyTitle: { fontSize: 34, lineHeight: 44, fontWeight: '800', color: color.white },
  emergencySub: { fontSize: 18, lineHeight: 26, color: color.white, textAlign: 'center' },
  tile: { minHeight: 84, flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: radius, borderWidth: 1, borderColor: color.line, backgroundColor: color.card, padding: 14 },
  tileIcon: { width: 54, height: 54, borderRadius: 27, backgroundColor: color.roseSoft, alignItems: 'center', justifyContent: 'center' },
  tileTitle: { fontSize: 20, lineHeight: 28, fontWeight: '700', color: color.plumDark },
  tileSub: { fontSize: 16, lineHeight: 23, color: color.soft },
  settings: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  settingsText: { fontSize: 18, fontWeight: '600', color: color.plum },
});
