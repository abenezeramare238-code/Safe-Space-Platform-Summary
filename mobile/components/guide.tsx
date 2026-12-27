import {
  cloneElement, createContext, useCallback, useContext, useEffect, useRef, useState, type ReactElement, type ReactNode, type Ref, type RefObject,
} from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Icon, type IconName } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { ease, themed, useTheme, type Touch } from '@/lib/theme';

export type SpotName = 'emergency' | 'police' | 'exit' | 'centers' | 'advisor' | 'report' | 'case' | 'language' | 'look' | 'settings';
export interface GuideStep { spot: SpotName; icon: IconName; title: string; body: string }
interface Found { view: RefObject<View | null>; copy: ReactNode }
export type Spots = Map<SpotName, Found>;
interface Box { x: number; y: number; width: number; height: number }

export const SpotsContext = createContext<Spots | null>(null);

/**
 * Marks a button that the guide can point at. The button itself is not changed.
 * The guide blurs the page and shows a sharp copy of the button in the same place.
 */
export function Spot({ name, copy, children }: { name: SpotName; copy?: ReactNode; children: ReactElement<{ ref?: Ref<View> }> }) {
  const spots = useContext(SpotsContext);
  const view = useRef<View>(null);
  useEffect(() => { spots?.set(name, { view, copy: copy ?? children }); });
  useEffect(() => () => { spots?.delete(name); }, [spots, name]);
  return cloneElement(children, { ref: view });
}

/** Android 12 and newer, and browsers, blur the page. Other phones only make it darker. */
export const BLURRED = { filter: Platform.OS === 'web' ? 'blur(3px)' : [{ blur: 3 }] } as ViewStyle;

const locate = (view: View | null) => new Promise<Box | null>((done) => {
  if (!view) return done(null);
  view.measureInWindow((x, y, width, height) => done(width ? { x, y, width, height } : null));
});
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
const RING = 7; // space between the button and its circle
const GAP = 20;

/** Shows the main buttons one by one. Exit always works, and nothing else on the page can be pressed by mistake. */
export function Guide({ steps, spots, page, onEnd }: { steps: GuideStep[]; spots: Spots; page: RefObject<ScrollView | null>; onEnd: () => void }) {
  const { t, lock } = useApp();
  const styles = useStyles();
  const { color, isDark, still } = useTheme();
  const { width, height } = useWindowDimensions();
  const edge = useSafeAreaInsets();
  const [at, setAt] = useState(0);
  const [shown, setShown] = useState<{ index: number; box: Box; exit: Box | null } | null>(null);
  const [tall, setTall] = useState(250);
  const frame = useRef<View>(null);
  const enter = useRef(new Animated.Value(0)).current;
  const beat = useRef(new Animated.Value(0)).current;

  const find = useCallback(async (index: number): Promise<{ box: Box; exit: Box | null } | null> => {
    const target = spots.get(steps[index].spot)?.view.current ?? null;
    page.current?.scrollTo({ y: 0, animated: false });
    await pause(60);
    const origin = await locate(frame.current);
    if (!origin) return null;
    let box = await locate(target);
    if (!box) return null;
    // On a small phone a button may be under the menu. Buttons in the bars themselves do not move.
    const hidden = box.y + box.height - (origin.y + origin.height - 100);
    const moves = ['emergency', 'centers', 'advisor', 'report', 'case'].includes(steps[index].spot);
    // With no room for the text over or under the button, the button goes up, right below the top bar.
    const over = box.y - origin.y;
    const cramped = over < 330 && origin.height - over - box.height < 300;
    const move = cramped ? over - 98 : hidden;
    if (moves && move > 0) {
      page.current?.scrollTo({ y: move, animated: false });
      await pause(60);
      box = (await locate(target)) ?? box;
    }
    const inside = (b: Box) => ({ ...b, x: b.x - origin.x, y: b.y - origin.y });
    const exit = await locate(spots.get('exit')?.view.current ?? null);
    return { box: inside(box), exit: exit && inside(exit) };
  }, [page, spots, steps]);

  useEffect(() => {
    let live = true;
    void find(at).then((place) => {
      if (!live) return;
      if (place) return setShown({ index: at, ...place });
      if (at < steps.length - 1) setAt(at + 1); else onEnd(); // the button is not on this page
    });
    return () => { live = false; };
  }, [at, find, width, height, steps.length, onEnd]);

  useEffect(() => {
    if (!shown) return;
    enter.setValue(still ? 1 : 0);
    if (!still) Animated.timing(enter, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start();
  }, [enter, shown, still]);
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(Animated.timing(beat, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== 'web' }));
    loop.start();
    return () => loop.stop();
  }, [beat, still]);

  if (!shown) return <View ref={frame} collapsable={false} style={[StyleSheet.absoluteFill, styles.dim]} />;

  const { box, exit } = shown;
  const step = steps[shown.index];
  const last = shown.index === steps.length - 1;
  const small = box.width < 130;
  const round = small ? 22 : 30;
  const ring = { left: box.x - RING, top: box.y - RING, width: box.width + RING * 2, height: box.height + RING * 2, borderRadius: round };
  const middle = box.x + box.width / 2;
  const least = edge.top + 12;
  const most = height - edge.bottom - 12 - tall;
  const below = box.y + box.height + RING + GAP;
  const above = box.y - RING - GAP - tall;
  // Under the button if there is room, else over it, else beside it (a phone on its side).
  const side = below <= most ? 'below' : above >= least ? 'above' : 'beside';
  const wide = Math.min(side === 'beside' ? 316 : 372, width - 28 - edge.left - edge.right);
  let left = Math.min(Math.max(14 + edge.left, middle - wide / 2), width - edge.right - 14 - wide);
  if (side === 'beside' && box.width > width * 0.6) left = step.spot === 'emergency' ? 0 : width; // clear of the words on a wide button
  else if (side === 'beside') left = middle < width / 2 ? Math.max(box.x + box.width + RING + GAP, left) : Math.min(box.x - RING - GAP - wide, left);
  left = Math.min(Math.max(14 + edge.left, left), width - edge.right - 14 - wide);
  const y0 = side === 'below' ? below : side === 'above' ? above : Math.max(least, width > height ? Math.min(most, box.y) : most);
  const tip = Math.min(Math.max(34, middle - left), wide - 34) - 11;

  return (
    <View ref={frame} collapsable={false} accessibilityViewIsModal style={[StyleSheet.absoluteFill, styles.dim]}>
      {!still && (
        <Animated.View style={[styles.ring, ring, { pointerEvents: 'none', opacity: beat.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }),
          transform: [{ scaleX: beat.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + 26 / ring.width] }) }, { scaleY: beat.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + 26 / ring.height] }) }] }]} />
      )}
      <View style={[styles.ring, ring, { pointerEvents: 'none', backgroundColor: isDark ? color.card : color.raised }]} />
      <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ pointerEvents: 'none', position: 'absolute', left: box.x, top: box.y, width: box.width, height: box.height }}>
        {spots.get(step.spot)?.copy}
      </View>
      {exit && (
        <Pressable accessibilityRole="button" accessibilityLabel={t.exit} onPress={lock} hitSlop={8}
          style={{ position: 'absolute', left: exit.x, top: exit.y, width: exit.width, height: exit.height }}>
          {step.spot !== 'exit' && <View aria-hidden style={{ flex: 1, pointerEvents: 'none' }}>{spots.get('exit')?.copy}</View>}
        </Pressable>
      )}
      <Animated.View onLayout={(e) => { const next = Math.ceil(e.nativeEvent.layout.height); if (Math.abs(next - tall) > 1) setTall(next); }}
        style={[styles.card, { left, top: y0, width: wide, opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [side === 'above' ? -10 : 10, 0] }) }] }]}>
        {side !== 'beside' && <View style={[styles.tip, { left: tip }, side === 'below' ? { top: -10 } : { bottom: -10 }]} />}
        <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={[styles.icon, step.spot === 'emergency' && { backgroundColor: color.sos }]}><Icon name={step.icon} size={24} color={step.spot === 'emergency' ? color.onSos : color.onFoam} /></View>
          <Text accessibilityRole="header" style={styles.title}>{step.title}</Text>
          {!last && (
            <Pressable accessibilityRole="button" accessibilityLabel={t.skip} onPress={onEnd} hitSlop={10}
              style={(touch: Touch) => [styles.skip, ease, touch.focused && { borderColor: color.brand }]}>
              <Text maxFontSizeMultiplier={1.3} style={styles.skipText}>{t.skip}</Text>
            </Pressable>
          )}
        </View>
        <Text style={styles.body}>{step.body}</Text>
        <View accessible accessibilityLabel={`${shown.index + 1} / ${steps.length}`} style={styles.dots}>
          {steps.map((s, i) => <View key={s.spot} style={[styles.dot, i <= shown.index && { backgroundColor: color.brand }, i === shown.index && { width: 22 }]} />)}
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {shown.index > 0 && <Button small kind="soft" label={t.back} style={{ flex: 1 }} onPress={() => setAt(shown.index - 1)} />}
          <Button small label={last ? t.guideEnd : t.guideNext} style={{ flex: 1.4 }} onPress={() => (last ? onEnd() : setAt(shown.index + 1))} />
        </View>
      </Animated.View>
    </View>
  );
}

const useStyles = themed((color) => ({
  dim: { backgroundColor: 'rgba(6,22,26,0.5)' },
  ring: { position: 'absolute', borderWidth: 4, borderColor: '#7FDCC4' },
  card: { position: 'absolute', gap: 12, padding: 16, borderRadius: 24, backgroundColor: color.card, boxShadow: '0 14px 40px rgba(3,14,17,0.45)' },
  tip: { position: 'absolute', width: 22, height: 22, borderRadius: 4, backgroundColor: color.card, transform: [{ rotate: '45deg' }] },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.foam, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 21, lineHeight: 28, fontWeight: '800', color: color.text },
  body: { fontSize: 17, lineHeight: 26, color: color.text },
  skip: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 12, borderWidth: 2, borderColor: 'transparent' },
  skipText: { fontSize: 15, lineHeight: 21, fontWeight: '700', color: color.soft },
  dots: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.line },
}));
