import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import { createContext, forwardRef, useCallback, useContext, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator, BackHandler, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text as RNText,
  TextInput, View, type StyleProp, type TextInputProps, type TextProps, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BLURRED, Guide, Spot, SpotsContext, type GuideStep, type Spots } from '@/components/guide';
import { Logo } from '@/components/logo';
import { NavBar } from '@/components/nav-bar';
import { useApp } from '@/lib/app-state';
import { goBack } from '@/lib/go-back';
import { LANGUAGES } from '@/lib/strings';
import { ease, lift, radius, themed, useLayout, useTheme, type Touch } from '@/lib/theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
export const Icon = (props: ComponentProps<typeof MaterialCommunityIcons>) => <MaterialCommunityIcons aria-hidden {...props} />;

export const Body = (props: TextProps) => <RNText {...props} style={[useStyles().body, props.style]} />;
export const Title = (props: TextProps) => <RNText accessibilityRole="header" {...props} style={[useStyles().title, props.style]} />;
export const Note = (props: TextProps) => <RNText {...props} style={[useStyles().note, props.style]} />;
export function Problem({ children }: { children?: ReactNode }) {
  const styles = useStyles();
  const { color } = useTheme();
  if (!children) return null;
  return (
    <View style={styles.problem}>
      <Icon name="alert-circle-outline" size={22} color={color.text} />
      <RNText accessibilityRole="alert" style={styles.problemText}>{children}</RNText>
    </View>
  );
}

/** `sos` is only for emergency actions. */
export function Button({ label, icon, onPress, kind = 'main', disabled = false, busy = false, small = false, style }: {
  label: string; icon?: IconName; onPress: () => void; kind?: 'main' | 'soft' | 'sos'; disabled?: boolean; busy?: boolean; small?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  const ink = { main: color.onBrand, soft: color.text, sos: color.onSos }[kind];
  const back = { main: color.brand, soft: color.card, sos: color.sos }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      // Without this, screen readers would also try to read the icon's symbol.
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={(touch: Touch) => [styles.button, small && styles.buttonSmall, ease, {
        backgroundColor: back, opacity: disabled ? 0.45 : 1,
        borderColor: touch.focused ? color.text : kind === 'soft' ? color.control : back,
      }, lift(color, touch), style]}
    >
      {busy ? <ActivityIndicator color={ink} /> : icon && <Icon name={icon} size={small ? 20 : 24} color={ink} />}
      <RNText style={[styles.buttonText, small && styles.buttonTextSmall, { color: ink }]}>{label}</RNText>
    </Pressable>
  );
}

export const Card = ({ children, tone = 'plain', style }: { children: ReactNode; tone?: 'plain' | 'soft' | 'sos'; style?: StyleProp<ViewStyle> }) => {
  const styles = useStyles();
  return <View style={[styles.card, tone === 'soft' && styles.cardSoft, tone === 'sos' && styles.cardSos, style]}>{children}</View>;
};

export const Field = forwardRef<TextInput, TextInputProps & { label: string; error?: string; small?: boolean }>(
  function Field({ label, error, small, ...props }, ref) {
    const styles = useStyles();
    const { color } = useTheme();
    const [active, setActive] = useState(false);
    const [over, setOver] = useState(false);
    return (
      <View style={{ gap: small ? 3 : 6 }} onPointerEnter={() => setOver(true)} onPointerLeave={() => setOver(false)}>
        <Body style={[{ fontWeight: '600' }, small && { fontSize: 15, lineHeight: 22 }]}>{label}</Body>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          // Nothing she types should be offered to a password manager or learned by the keyboard.
          autoComplete="off" importantForAutofill="no" textContentType="none" autoCorrect={false} spellCheck={false}
          placeholderTextColor={color.soft}
          {...props}
          onFocus={(e) => { setActive(true); props.onFocus?.(e); }}
          onBlur={(e) => { setActive(false); props.onBlur?.(e); }}
          style={[styles.input, small && styles.inputSmall, ease, props.multiline && styles.inputLong,
            { borderColor: active || over ? color.brand : error ? color.text : color.control, boxShadow: active ? `0 0 0 4px ${color.glow}` : undefined }, props.style]}
        />
        <Problem>{error}</Problem>
      </View>
    );
  },
);

export const Bullets = ({ items, icon = 'circle-small' }: { items: string[]; icon?: IconName }) => {
  const { color } = useTheme();
  return (
    <View style={{ gap: 12 }}>
      {items.map((item) => (
        <View key={item} style={{ flexDirection: 'row', gap: 10 }}>
          <Icon name={icon} size={24} color={color.brand} />
          <Body style={{ flex: 1 }}>{item}</Body>
        </View>
      ))}
    </View>
  );
};

/** One choice from a few, side by side. Stacks on very small phones. */
export function Choices<T extends string>({ options, value, onChange }: { options: [T, string, IconName?][]; value: T; onChange: (value: T) => void }) {
  const styles = useStyles();
  const { color } = useTheme();
  const { small } = useLayout();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: small ? 'column' : 'row', gap: 8 }}>
      {options.map(([key, label, icon]) => {
        const on = key === value;
        return (
          <Pressable key={key} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={() => onChange(key)}
            style={(touch: Touch) => [styles.choice, ease, !small && { flex: 1 }, {
              backgroundColor: on ? color.brand : touch.hovered ? color.raised : color.card, borderColor: touch.focused ? color.text : on ? color.brand : color.control,
            }, lift(color, touch)]}>
            {icon && <Icon name={icon} size={22} color={on ? color.onBrand : color.text} />}
            <RNText style={[styles.choiceText, { color: on ? color.onBrand : color.text }]}>{label}</RNText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The gradient behind every page except the calculator. */
export function Backdrop({ children }: { children: ReactNode }) {
  const { color } = useTheme();
  return <LinearGradient colors={color.sky} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={{ flex: 1 }}>{children}</LinearGradient>;
}

/** The buttons are drawn small, but a finger may land a little outside them. */
const TOUCH = { top: 8, bottom: 8, left: 3, right: 3 };
const SHORT = { am: 'አማ', sid: 'Sid', en: 'EN' };

/** Back on the left. Exit, language and light or dark on the right, in the same place on every inner page. It never scrolls away. */
function TopBar({ back, onBack, choosing, onLanguage }: { back: boolean; onBack: () => void; choosing: boolean; onLanguage: () => void }) {
  const { lock, t, language, settings } = useApp();
  const styles = useStyles();
  const { color, isDark, setAppearance } = useTheme();
  const { width } = useLayout();
  const roomy = width >= 380;
  const edge = useSafeAreaInsets();
  const side = (touch: Touch) => [styles.side, ease, { borderColor: touch.focused ? color.brand : color.control }, lift(color, touch)];
  return (
    // Its own colour, up to the top edge of the phone, so the page below is clearly separate.
    <View style={[styles.topBar, { marginTop: -edge.top, paddingTop: edge.top, marginRight: -edge.right, paddingRight: edge.right }]}>
      <View style={styles.header}>
        {back ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t.back} onPress={onBack} hitSlop={TOUCH} style={side}>
            <Icon name="arrow-left" size={24} color={color.text} />
          </Pressable>
        ) : <Logo height={52} color={color.brand} label={settings.platform_name} />}
        <View style={{ flex: 1 }} />
        <Spot name="exit">
          <Pressable accessibilityRole="button" accessibilityLabel={t.exit} onPress={lock} hitSlop={TOUCH}
            style={(touch: Touch) => [styles.exit, ease, { borderColor: touch.focused ? color.brand : color.exit }, lift(color, touch)]}>
            <Icon name="exit-to-app" size={18} color={color.onExit} />
            <RNText maxFontSizeMultiplier={1.3} style={styles.exitText}>{t.exit}</RNText>
          </Pressable>
        </Spot>
        <Spot name="language">
          <Pressable accessibilityRole="button" accessibilityLabel={t.language} accessibilityState={{ expanded: choosing }} onPress={onLanguage} hitSlop={TOUCH}
            style={(touch: Touch) => [side(touch), { width: 'auto', flexDirection: 'row', gap: 2, paddingHorizontal: 6 }]}>
            <Icon name="translate" size={18} color={color.text} />
            <RNText maxFontSizeMultiplier={1.2} style={styles.short}>{SHORT[language]}</RNText>
            {roomy && <Icon name={choosing ? 'chevron-up' : 'chevron-down'} size={15} color={color.text} />}
          </Pressable>
        </Spot>
        <Spot name="look">
          <Pressable accessibilityRole="button" accessibilityLabel={t.switchLook} onPress={() => setAppearance(isDark ? 'light' : 'dark')} hitSlop={TOUCH} style={side}>
            <Icon name={isDark ? 'weather-sunny' : 'weather-night'} size={20} color={color.text} />
          </Pressable>
        </Spot>
      </View>
    </View>
  );
}

/** The list under the language button. Pressing anywhere else closes it. */
function LanguageMenu({ onClose }: { onClose: () => void }) {
  const { t, language, setLanguage } = useApp();
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable accessible={false} tabIndex={-1} onPress={onClose} style={StyleSheet.absoluteFill} />
      <View pointerEvents="box-none" style={styles.menuFrame}>
        <View accessibilityRole="menu" accessibilityLabel={t.language} style={styles.menu}>
          {LANGUAGES.map(([code, name]) => {
            const on = code === language;
            return (
              <Pressable key={code} accessibilityRole="menuitem" accessibilityLabel={name} accessibilityState={{ selected: on }} onPress={() => { setLanguage(code); onClose(); }}
                style={(touch: Touch) => [styles.menuItem, ease, (on || touch.hovered || touch.pressed) && { backgroundColor: color.foam }, touch.focused && { borderColor: color.brand }]}>
                <RNText style={[styles.menuText, on && { fontWeight: '700', color: color.onFoam }]}>{name}</RNText>
                {on && <Icon name="check" size={20} color={color.onFoam} />}
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

function useTyping() {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const on = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const off = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => { on.remove(); off.remove(); };
  }, []);
  return typing;
}

const Scroller = createContext<{ current: ScrollView | null } | null>(null);
/** Steps inside one page call this, so that each step starts at the top. */
export function useTop(step: unknown) {
  const page = useContext(Scroller);
  useEffect(() => { page?.current?.scrollTo({ y: 0, animated: false }); }, [page, step]);
}

/** Page frame. `cover` replaces the page but leaves Exit in reach. `nav={false}` hides the menu while she writes, so a slip cannot lose her words. */
/** Plain padding. The library's own SafeAreaView measures itself again on every frame, which can shake a page. */
export function SafeArea({ style, hidden = false, children }: { style?: ViewStyle; hidden?: boolean; children: ReactNode }) {
  const { top, right, bottom, left } = useSafeAreaInsets();
  return (
    <View collapsable={false} aria-hidden={hidden || undefined} importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      style={[{ flex: 1, paddingTop: top, paddingRight: right, paddingBottom: bottom, paddingLeft: left }, style, hidden && { ...BLURRED, pointerEvents: 'none' }]}>
      {children}
    </View>
  );
}

export function Screen({ title, back = true, children, cover, footer, float, scroll = true, nav = true, popup, onBack, guide, onGuideEnd }: {
  title?: string; back?: boolean; children: ReactNode; cover?: ReactNode; footer?: ReactNode;
  /** A button that stays in the lower right corner, over the page */
  float?: ReactNode;
  scroll?: boolean; nav?: boolean;
  /** A <Popup> over the page */
  popup?: ReactNode;
  /** When something is open inside the page, Back closes that first */
  onBack?: () => void;
  /** While set, the page is blurred and its main buttons are explained one by one */
  guide?: GuideStep[] | null; onGuideEnd?: () => void;
}) {
  const styles = useStyles();
  const { rail } = useLayout();
  const typing = useTyping();
  const [choosing, setChoosing] = useState(false);
  const spots = useRef<Spots>(new Map()).current;
  const leave = guide && onGuideEnd ? onGuideEnd : choosing ? () => setChoosing(false) : onBack ?? (back ? goBack : null);
  const latest = useRef(leave);
  latest.current = leave;
  useFocusEffect(useCallback(() => { // Android's own Back button does the same
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { latest.current?.(); return latest.current !== null; });
    return () => { subscription.remove(); setChoosing(false); };
  }, []));
  const page = useRef<ScrollView>(null);
  const menu = nav && !cover ? <NavBar rail={rail} /> : null;
  const heading = title ? <Title>{title}</Title> : null;
  return (
    <Backdrop>
      <SpotsContext.Provider value={spots}>
      <SafeArea hidden={!!guide} style={{ flexDirection: rail ? 'row' : 'column' }}>
        {rail && !popup && menu}
        <View style={{ flex: 1 }}>
          <TopBar back={back} onBack={() => leave?.()} choosing={choosing} onLanguage={() => setChoosing(!choosing)} />
          {/* Only while the keyboard is open. On Android it otherwise keeps the last keyboard position,
              and a page without the menu would grow and shrink forever. */}
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={!typing ? undefined : Platform.OS === 'ios' ? 'padding' : 'height'}>
            {cover ? <ScrollView contentContainerStyle={styles.cover} keyboardShouldPersistTaps="handled">{cover}</ScrollView> : (
              <Scroller.Provider value={page}>
                {scroll
                  ? <ScrollView ref={page} contentContainerStyle={[styles.content, !!float && { paddingBottom: 104 }]} keyboardShouldPersistTaps="handled">{heading}{children}</ScrollView>
                  : <View style={styles.fixed}><View style={{ paddingHorizontal: 18 }}>{heading}</View>{children}</View>}
                {footer}
                {float && <View pointerEvents="box-none" style={styles.float}>{float}</View>}
              </Scroller.Provider>
            )}
            {popup}
            {choosing && <LanguageMenu onClose={() => setChoosing(false)} />}
          </KeyboardAvoidingView>
          {!rail && !typing && !popup && menu}
        </View>
      </SafeArea>
      {guide && onGuideEnd && <Guide steps={guide} spots={spots} page={page} onEnd={onGuideEnd} />}
      </SpotsContext.Provider>
    </Backdrop>
  );
}

export function Working({ label }: { label: string }) {
  const { color } = useTheme();
  return (
    <View accessibilityLiveRegion="polite" style={{ alignItems: 'center', gap: 14, padding: 24 }}>
      <ActivityIndicator size="large" color={color.brand} />
      <Body style={{ textAlign: 'center' }}>{label}</Body>
    </View>
  );
}

const useStyles = themed((color) => ({
  body: { fontSize: 18, lineHeight: 27, color: color.text },
  title: { fontSize: 26, lineHeight: 36, fontWeight: '700', color: color.text },
  note: { fontSize: 16, lineHeight: 24, color: color.soft },
  problem: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  problemText: { flex: 1, fontSize: 16, lineHeight: 24, color: color.text, fontWeight: '600' },
  button: { minHeight: 58, borderRadius: 16, borderWidth: 2, paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  buttonSmall: { minHeight: 48, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8, gap: 8 },
  buttonTextSmall: { fontSize: 16, lineHeight: 24 },
  buttonText: { fontSize: 19, lineHeight: 27, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  choice: { minHeight: 56, borderRadius: 14, borderWidth: 2, paddingHorizontal: 8, paddingVertical: 10, gap: 6, alignItems: 'center', justifyContent: 'center' },
  choiceText: { fontSize: 16, lineHeight: 23, fontWeight: '600', textAlign: 'center' },
  card: { backgroundColor: color.card, borderRadius: radius, borderWidth: 1, borderColor: color.line, padding: 18, gap: 12 },
  cardSoft: { backgroundColor: color.foam, borderColor: color.foam },
  cardSos: { borderColor: color.sos, borderWidth: 2 },
  input: { minHeight: 56, borderRadius: 14, borderWidth: 2, backgroundColor: color.card, paddingHorizontal: 14, paddingVertical: 10, fontSize: 18, color: color.text },
  inputSmall: { minHeight: 46, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6, fontSize: 16 },
  inputLong: { minHeight: 150, textAlignVertical: 'top' },
  topBar: { zIndex: 1, backgroundColor: color.foam, borderBottomLeftRadius: 22, borderBottomRightRadius: 22, boxShadow: '0 3px 12px rgba(6,22,26,0.18)' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 12, width: '100%', maxWidth: 960, alignSelf: 'center' },
  menuFrame: { paddingTop: 6, width: '100%', maxWidth: 960, alignSelf: 'center', paddingHorizontal: 12, alignItems: 'flex-end' },
  menu: { minWidth: 190, padding: 6, gap: 2, borderRadius: 16, borderWidth: 1, borderColor: color.line, backgroundColor: color.card, boxShadow: '0 10px 26px rgba(6,22,26,0.28)' },
  menuItem: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, borderRadius: 11, borderWidth: 1, borderColor: 'transparent', paddingHorizontal: 14 },
  menuText: { fontSize: 17, lineHeight: 25, fontWeight: '500', color: color.text },
  side: { width: 40, minHeight: 40, borderRadius: 12, borderWidth: 2, backgroundColor: color.card, alignItems: 'center', justifyContent: 'center' },
  short: { fontSize: 13, fontWeight: '700', color: color.text },
  exit: { minHeight: 40, borderRadius: 12, borderWidth: 2, backgroundColor: color.exit, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  exitText: { color: color.onExit, fontSize: 15, lineHeight: 21, fontWeight: '800' },
  content: { padding: 18, gap: 16, paddingBottom: 28, width: '100%', maxWidth: 960, alignSelf: 'center' },
  float: { position: 'absolute', bottom: 12, width: '100%', maxWidth: 960, alignSelf: 'center', alignItems: 'flex-end', paddingHorizontal: 18 },
  fixed: { flex: 1, width: '100%', maxWidth: 960, alignSelf: 'center' },
  cover: { flexGrow: 1, justifyContent: 'center', padding: 22, gap: 16, width: '100%', maxWidth: 620, alignSelf: 'center' },
}));
