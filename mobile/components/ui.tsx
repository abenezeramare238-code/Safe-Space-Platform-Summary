import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { createContext, forwardRef, useContext, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text as RNText,
  TextInput, View, type StyleProp, type TextInputProps, type TextProps, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NavBar } from '@/components/nav-bar';
import { useApp } from '@/lib/app-state';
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
export function Button({ label, icon, onPress, kind = 'main', disabled = false, busy = false, style }: {
  label: string; icon?: IconName; onPress: () => void; kind?: 'main' | 'soft' | 'sos'; disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle>;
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
      style={(touch: Touch) => [styles.button, ease, {
        backgroundColor: back, opacity: disabled ? 0.45 : 1,
        borderColor: touch.focused ? color.text : kind === 'soft' ? color.control : back,
      }, lift(color, touch), style]}
    >
      {busy ? <ActivityIndicator color={ink} /> : icon && <Icon name={icon} size={24} color={ink} />}
      <RNText style={[styles.buttonText, { color: ink }]}>{label}</RNText>
    </Pressable>
  );
}

export const Card = ({ children, tone = 'plain', style }: { children: ReactNode; tone?: 'plain' | 'soft' | 'sos'; style?: StyleProp<ViewStyle> }) => {
  const styles = useStyles();
  return <View style={[styles.card, tone === 'soft' && styles.cardSoft, tone === 'sos' && styles.cardSos, style]}>{children}</View>;
};

export const Field = forwardRef<TextInput, TextInputProps & { label: string; error?: string }>(
  function Field({ label, error, ...props }, ref) {
    const styles = useStyles();
    const { color } = useTheme();
    const [active, setActive] = useState(false);
    const [over, setOver] = useState(false);
    return (
      <View style={{ gap: 6 }} onPointerEnter={() => setOver(true)} onPointerLeave={() => setOver(false)}>
        <Body style={{ fontWeight: '600' }}>{label}</Body>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          // Nothing she types should be offered to a password manager or learned by the keyboard.
          autoComplete="off" importantForAutofill="no" textContentType="none" autoCorrect={false} spellCheck={false}
          placeholderTextColor={color.soft}
          {...props}
          onFocus={(e) => { setActive(true); props.onFocus?.(e); }}
          onBlur={(e) => { setActive(false); props.onBlur?.(e); }}
          style={[styles.input, ease, props.multiline && styles.inputLong,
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

/** The large Exit button that every inner screen has. It never scrolls away. */
function TopBar({ back }: { back: boolean }) {
  const { lock, t } = useApp();
  const styles = useStyles();
  const { color, isDark, setAppearance } = useTheme();
  const { rail } = useLayout();
  const height = rail ? 46 : 58;
  const side = (touch: Touch) => [styles.side, ease, { minHeight: height, borderColor: touch.focused ? color.brand : color.control }, lift(color, touch)];
  return (
    <View style={styles.header}>
      {back && (
        <Pressable accessibilityRole="button" accessibilityLabel={t.back} onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} style={side}>
          <Icon name="arrow-left" size={28} color={color.text} />
        </Pressable>
      )}
      <Pressable accessibilityRole="button" accessibilityLabel={t.exit} onPress={lock} hitSlop={8}
        style={(touch: Touch) => [styles.exit, ease, { minHeight: height, borderColor: touch.focused ? color.brand : color.exit }, lift(color, touch)]}>
        <Icon name="exit-to-app" size={26} color={color.onExit} />
        <RNText style={styles.exitText}>{t.exit}</RNText>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={t.switchLook} onPress={() => setAppearance(isDark ? 'light' : 'dark')} style={side}>
        <Icon name={isDark ? 'weather-sunny' : 'weather-night'} size={25} color={color.text} />
      </Pressable>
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
export function SafeArea({ style, children }: { style?: ViewStyle; children: ReactNode }) {
  const { top, right, bottom, left } = useSafeAreaInsets();
  return (
    <View style={[{ flex: 1, paddingTop: top, paddingRight: right, paddingBottom: bottom, paddingLeft: left }, style]}>
      {children}
    </View>
  );
}

export function Screen({ title, back = true, children, cover, footer, scroll = true, nav = true }: {
  title?: string; back?: boolean; children: ReactNode; cover?: ReactNode; footer?: ReactNode; scroll?: boolean; nav?: boolean;
}) {
  const styles = useStyles();
  const { rail } = useLayout();
  const typing = useTyping();
  const page = useRef<ScrollView>(null);
  const menu = nav && !cover ? <NavBar rail={rail} /> : null;
  const heading = title ? <Title>{title}</Title> : null;
  return (
    <Backdrop>
      <SafeArea style={{ flexDirection: rail ? 'row' : 'column' }}>
        {rail && menu}
        <View style={{ flex: 1 }}>
          <TopBar back={back} />
          {/* Only while the keyboard is open. On Android it otherwise keeps the last keyboard position,
              and a page without the menu would grow and shrink forever. */}
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={!typing ? undefined : Platform.OS === 'ios' ? 'padding' : 'height'}>
            {cover ? <ScrollView contentContainerStyle={styles.cover} keyboardShouldPersistTaps="handled">{cover}</ScrollView> : (
              <Scroller.Provider value={page}>
                {scroll
                  ? <ScrollView ref={page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">{heading}{children}</ScrollView>
                  : <View style={styles.fixed}><View style={{ paddingHorizontal: 18 }}>{heading}</View>{children}</View>}
                {footer}
              </Scroller.Provider>
            )}
          </KeyboardAvoidingView>
          {!rail && !typing && menu}
        </View>
      </SafeArea>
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
  buttonText: { fontSize: 19, lineHeight: 27, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  choice: { minHeight: 56, borderRadius: 14, borderWidth: 2, paddingHorizontal: 8, paddingVertical: 10, gap: 6, alignItems: 'center', justifyContent: 'center' },
  choiceText: { fontSize: 16, lineHeight: 23, fontWeight: '600', textAlign: 'center' },
  card: { backgroundColor: color.card, borderRadius: radius, borderWidth: 1, borderColor: color.line, padding: 18, gap: 12 },
  cardSoft: { backgroundColor: color.foam, borderColor: color.foam },
  cardSos: { borderColor: color.sos, borderWidth: 2 },
  input: { minHeight: 56, borderRadius: 14, borderWidth: 2, backgroundColor: color.card, paddingHorizontal: 14, paddingVertical: 10, fontSize: 18, color: color.text },
  inputLong: { minHeight: 150, textAlignVertical: 'top' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8, width: '100%', maxWidth: 960, alignSelf: 'center' },
  side: { width: 58, borderRadius: 16, borderWidth: 2, backgroundColor: color.card, alignItems: 'center', justifyContent: 'center' },
  exit: { flex: 1, borderRadius: 16, borderWidth: 3, backgroundColor: color.exit, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  exitText: { color: color.onExit, fontSize: 21, lineHeight: 30, fontWeight: '800' },
  content: { padding: 18, gap: 16, paddingBottom: 28, width: '100%', maxWidth: 960, alignSelf: 'center' },
  fixed: { flex: 1, width: '100%', maxWidth: 960, alignSelf: 'center' },
  cover: { flexGrow: 1, justifyContent: 'center', padding: 22, gap: 16, width: '100%', maxWidth: 620, alignSelf: 'center' },
}));
