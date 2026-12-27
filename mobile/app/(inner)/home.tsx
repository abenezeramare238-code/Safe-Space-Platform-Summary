import { router, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Spot, type GuideStep } from '@/components/guide';
import { AlertCard, callNumber, HAWASSA_POLICE, useEmergency } from '@/components/help';
import { Button, Icon, Note, Screen, Title, type IconName } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import * as store from '@/lib/store';
import { ease, radius, themed, useLayout, useTheme, type Touch } from '@/lib/theme';

function Tile({ icon, title, sub, href, row = false, ref }: { icon: IconName; title: string; sub: string; href: Href; row?: boolean; ref?: Ref<View> }) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <Pressable ref={ref} accessibilityRole="button" accessibilityLabel={`${title}. ${sub}`} onPress={() => router.push(href)}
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

/** Always in reach. It opens the phone's dialler with the number in it; she presses call herself. */
function PoliceButton({ ref }: { ref?: Ref<View> }) {
  const { t } = useApp();
  const styles = useStyles();
  const { color } = useTheme();
  const { wide, rail } = useLayout();
  const round = !wide || rail; // small, so that it covers little of the page
  return (
    <Pressable ref={ref} accessibilityRole="button" accessibilityLabel={`${t.callPolice}. ${HAWASSA_POLICE}`} onPress={() => callNumber(HAWASSA_POLICE)}
      style={({ pressed, hovered, focused }: Touch) => [styles.police, round && styles.policeRound, ease, {
        borderColor: focused ? color.text : color.card, boxShadow: `0 ${hovered ? 8 : 5}px ${hovered ? 24 : 16}px rgba(6,22,26,0.38)`, transform: [{ scale: pressed ? 0.96 : 1 }],
      }]}>
      <Icon name="phone" size={round ? 22 : 26} color={color.onBrand} />
      <View>
        <Text maxFontSizeMultiplier={1.2} style={[styles.policeText, round && { fontSize: 13, lineHeight: 17, textAlign: 'center' }]}>{round ? t.police : t.callPolice}</Text>
        <Text maxFontSizeMultiplier={1.2} style={[styles.policeNumber, round && { fontSize: 15, lineHeight: 18, textAlign: 'center' }]}>{HAWASSA_POLICE}</Text>
      </View>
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
  const [guiding, setGuiding] = useState(false);
  const steps = useMemo(() => {
    const all: (GuideStep | false)[] = [
      { spot: 'emergency', icon: 'alert', title: t.emergency, body: t.guideEmergency },
      { spot: 'police', icon: 'phone', title: t.callPolice, body: t.guidePolice },
      { spot: 'exit', icon: 'exit-to-app', title: t.exit, body: t.guideExit },
      { spot: 'centers', icon: 'map-marker-radius-outline', title: t.nearest, body: t.guideNearest },
      settings.advisor_enabled && { spot: 'advisor', icon: 'message-text-outline', title: t.advisor, body: t.guideAdvisor },
      { spot: 'report', icon: 'file-document-edit-outline', title: t.contact, body: t.guideReport },
      { spot: 'case', icon: 'folder-heart-outline', title: t.myCase, body: t.guideCase },
      { spot: 'language', icon: 'translate', title: t.language, body: t.guideLanguage },
      { spot: 'look', icon: 'theme-light-dark', title: t.guideLookTitle, body: t.guideLook },
      { spot: 'settings', icon: 'cog-outline', title: t.navSettings, body: t.guideSettings },
    ];
    return all.filter((step): step is GuideStep => !!step);
  }, [t, settings.advisor_enabled]);
  const endGuide = useCallback(() => setGuiding(false), []);
  // By itself only once, the first time she comes in. An emergency always goes first.
  const busy = useRef(false);
  busy.current = emergency.cover !== null;
  useEffect(() => {
    void store.read('guided', false).then((seen) => {
      if (seen) return;
      void store.write('guided', true).catch(() => undefined);
      if (!busy.current) setGuiding(true);
    });
  }, []);
  const tile = (spot: GuideStep['spot'], look: { icon: IconName; title: string; sub: string; href: Href }) => (
    <Spot name={spot} copy={<Tile {...look} />}><Tile {...look} row={row} /></Spot>
  );
  return (
    <Screen back={false} cover={emergency.cover} guide={guiding && !emergency.cover ? steps : null} onGuideEnd={endGuide}
      float={<Spot name="police"><PoliceButton /></Spot>}>
      <View><Title>{t.homeTitle}</Title><Note>{t.homeBody}</Note></View>
      <Spot name="emergency">
      <Pressable accessibilityRole="button" accessibilityLabel={`${t.emergency}. ${t.emergencySub}`} onPress={emergency.ask}
        style={({ pressed, hovered, focused }: Touch) => [styles.emergency, ease, {
          backgroundColor: pressed ? color.sosDeep : color.sos, borderColor: focused ? color.text : pressed ? color.sosDeep : color.sos,
          boxShadow: `0 ${hovered ? 10 : 6}px ${hovered ? 30 : 18}px rgba(184,17,47,${hovered ? 0.5 : 0.32})`, transform: [{ scale: pressed ? 0.98 : 1 }],
        }]}>
        <Icon name="alert" size={48} color={color.onSos} />
        <Text style={styles.emergencyTitle}>{t.emergency}</Text>
        <Text style={styles.emergencySub}>{t.emergencySub}</Text>
      </Pressable>
      </Spot>
      <AlertCard onMistake={emergency.mistake} />
      <View style={{ flexDirection: row ? 'row' : 'column', flexWrap: row ? 'wrap' : 'nowrap', gap: 12 }}>
        {tile('centers', { icon: 'map-marker-radius-outline', title: t.nearest, sub: t.nearestSub, href: '/nearest' })}
        {settings.advisor_enabled && tile('advisor', { icon: 'message-text-outline', title: t.advisor, sub: t.advisorSub, href: '/advisor' })}
        {tile('report', { icon: 'file-document-edit-outline', title: t.contact, sub: t.contactSub, href: '/contact' })}
        {tile('case', { icon: 'folder-heart-outline', title: t.myCase, sub: t.myCaseSub, href: '/my-case' })}
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Button style={{ flex: 1 }} kind="soft" icon="gesture-tap-button" label={t.guide} onPress={() => setGuiding(true)} />
        <Button style={{ flex: 1 }} kind="soft" icon="help-circle-outline" label={t.help} onPress={() => router.push('/help')} />
      </View>
    </Screen>
  );
}

const useStyles = themed((color) => ({
  emergency: { minHeight: 176, borderRadius: 28, borderWidth: 3, alignItems: 'center', justifyContent: 'center', padding: 18, gap: 4 },
  emergencyTitle: { fontSize: 34, lineHeight: 44, fontWeight: '800', color: color.onSos },
  emergencySub: { fontSize: 18, lineHeight: 26, color: color.onSos, textAlign: 'center' },
  police: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 30, borderWidth: 2, paddingLeft: 16, paddingRight: 20, paddingVertical: 6, backgroundColor: color.brand },
  policeRound: { width: 78, height: 78, borderRadius: 39, flexDirection: 'column', justifyContent: 'center', gap: 1, paddingLeft: 0, paddingRight: 0, paddingVertical: 0 },
  policeText: { fontSize: 15, lineHeight: 21, fontWeight: '700', color: color.onBrand },
  policeNumber: { fontSize: 19, lineHeight: 24, fontWeight: '800', color: color.onBrand },
  tile: { minHeight: 88, flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: radius, borderWidth: 2, padding: 14 },
  tileIcon: { width: 54, height: 54, borderRadius: 27, backgroundColor: color.foam, alignItems: 'center', justifyContent: 'center' },
  tileTitle: { fontSize: 20, lineHeight: 28, fontWeight: '700', color: color.text },
  tileSub: { fontSize: 16, lineHeight: 23, color: color.soft },
}));
