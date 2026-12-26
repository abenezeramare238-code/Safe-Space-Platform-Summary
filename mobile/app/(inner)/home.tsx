import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { useEmergency } from '@/components/help';
import { Body, Button, Icon, Note, Screen, Title, type IconName } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { ease, radius, themed, useLayout, useTheme, type Touch } from '@/lib/theme';

function Tile({ icon, title, sub, href, row }: { icon: IconName; title: string; sub: string; href: Href; row: boolean }) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${sub}`} onPress={() => router.push(href)}
      style={({ pressed, hovered, focused }: Touch) => [styles.tile, ease, row && { flexGrow: 1, flexBasis: 280 }, {
        backgroundColor: hovered ? color.raised : color.card, borderColor: hovered || focused ? color.brand : color.line,
        boxShadow: hovered ? `0 6px 20px ${color.glow}` : undefined, transform: [{ scale: pressed ? 0.98 : 1 }],
      }]}>
      <View style={styles.tileIcon}><Icon name={icon} size={28} color={color.onFoam} /></View>
      <View style={{ flex: 1 }}>
        <Text style={styles.tileTitle}>{title}</Text>
        <Text style={styles.tileSub}>{sub}</Text>
      </View>
      <Icon name="chevron-right" size={28} color={color.soft} />
    </Pressable>
  );
}

export default function Home() {
  const { t, settings } = useApp();
  const styles = useStyles();
  const { color } = useTheme();
  const { wide, rail } = useLayout();
  const emergency = useEmergency();
  const row = wide || rail;
  const [video, setVideo] = useState(false);
  const videoCover = video && (settings.tutorial_url ? (
    <>
      <Title>{t.tutorialAsk}</Title>
      <Body>{t.tutorialBody}</Body>
      <Button icon="play-circle-outline" label={t.tutorialOpen} onPress={() => { setVideo(false); void Linking.openURL(settings.tutorial_url!); }} />
      <Button kind="soft" label={t.cancel} onPress={() => setVideo(false)} />
    </>
  ) : (
    <>
      <Title>{t.tutorial}</Title>
      <Body>{t.tutorialNone}</Body>
      <Button label={t.help} onPress={() => { setVideo(false); router.push('/help'); }} />
      <Button kind="soft" label={t.close} onPress={() => setVideo(false)} />
    </>
  ));
  return (
    <Screen back={false} cover={emergency.cover ?? (videoCover || undefined)}>
      <View><Note>{settings.platform_name}</Note><Title>{t.homeTitle}</Title><Note>{t.homeBody}</Note></View>
      <Pressable accessibilityRole="button" accessibilityLabel={`${t.emergency}. ${t.emergencySub}`} onPress={emergency.ask}
        style={({ pressed, hovered, focused }: Touch) => [styles.emergency, ease, {
          backgroundColor: pressed ? color.sosDeep : color.sos, borderColor: focused ? color.text : pressed ? color.sosDeep : color.sos,
          boxShadow: `0 ${hovered ? 10 : 6}px ${hovered ? 30 : 18}px rgba(184,17,47,${hovered ? 0.5 : 0.32})`, transform: [{ scale: pressed ? 0.98 : 1 }],
        }]}>
        <Icon name="alert" size={48} color={color.onSos} />
        <Text style={styles.emergencyTitle}>{t.emergency}</Text>
        <Text style={styles.emergencySub}>{t.emergencySub}</Text>
      </Pressable>
      <View style={{ flexDirection: row ? 'row' : 'column', flexWrap: row ? 'wrap' : 'nowrap', gap: 12 }}>
        {settings.advisor_enabled && <Tile row={row} icon="message-text-outline" title={t.advisor} sub={t.advisorSub} href="/advisor" />}
        <Tile row={row} icon="phone-outline" title={t.contact} sub={t.contactSub} href="/contact" />
        <Tile row={row} icon="folder-heart-outline" title={t.myCase} sub={t.myCaseSub} href="/my-case" />
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Button style={{ flex: 1 }} kind="soft" icon="play-circle-outline" label={t.tutorial} onPress={() => setVideo(true)} />
        <Button style={{ flex: 1 }} kind="soft" icon="help-circle-outline" label={t.help} onPress={() => router.push('/help')} />
      </View>
    </Screen>
  );
}

const useStyles = themed((color) => ({
  emergency: { minHeight: 176, borderRadius: 28, borderWidth: 3, alignItems: 'center', justifyContent: 'center', padding: 18, gap: 4 },
  emergencyTitle: { fontSize: 34, lineHeight: 44, fontWeight: '800', color: color.onSos },
  emergencySub: { fontSize: 18, lineHeight: 26, color: color.onSos, textAlign: 'center' },
  tile: { minHeight: 88, flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: radius, borderWidth: 2, padding: 14 },
  tileIcon: { width: 54, height: 54, borderRadius: 27, backgroundColor: color.foam, alignItems: 'center', justifyContent: 'center' },
  tileTitle: { fontSize: 20, lineHeight: 28, fontWeight: '700', color: color.text },
  tileSub: { fontSize: 16, lineHeight: 23, color: color.soft },
}));
