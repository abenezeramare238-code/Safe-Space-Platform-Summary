import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { forwardRef, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text as RNText,
  TextInput, View, type TextInputProps, type TextProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '@/lib/app-state';
import { color, radius } from '@/lib/theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
export const Icon = MaterialCommunityIcons;

export const Body = (props: TextProps) => <RNText {...props} style={[styles.body, props.style]} />;
export const Title = (props: TextProps) => <RNText accessibilityRole="header" {...props} style={[styles.title, props.style]} />;
export const Note = (props: TextProps) => <RNText {...props} style={[styles.note, props.style]} />;
export const Problem = ({ children }: { children?: ReactNode }) =>
  children ? <RNText accessibilityRole="alert" style={styles.problem}>{children}</RNText> : null;

export function Button({ label, icon, onPress, kind = 'main', disabled = false, busy = false }: {
  label: string; icon?: IconName; onPress: () => void; kind?: 'main' | 'soft' | 'danger'; disabled?: boolean; busy?: boolean;
}) {
  const ink = kind === 'soft' ? color.plum : color.white;
  const back = { main: color.plum, soft: color.white, danger: color.red }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      // Without this, screen readers would also try to read the icon's symbol.
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [styles.button, kind === 'soft' && styles.buttonSoft, { backgroundColor: back, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }]}
    >
      {busy ? <ActivityIndicator color={ink} /> : icon && <Icon name={icon} size={24} color={ink} />}
      <RNText style={[styles.buttonText, { color: ink }]}>{label}</RNText>
    </Pressable>
  );
}

export const Card = ({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'soft' | 'danger' }) => (
  <View style={[styles.card, tone === 'soft' && styles.cardSoft, tone === 'danger' && styles.cardDanger]}>{children}</View>
);

export const Field = forwardRef<TextInput, TextInputProps & { label: string; error?: string }>(
  function Field({ label, error, ...props }, ref) {
    return (
      <View style={{ gap: 6 }}>
        <Body style={{ fontWeight: '600' }}>{label}</Body>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          // Nothing she types should be offered to a password manager or learned by the keyboard.
          autoComplete="off" importantForAutofill="no" textContentType="none" autoCorrect={false} spellCheck={false}
          placeholderTextColor={color.soft}
          {...props}
          style={[styles.input, props.multiline && styles.inputLong, !!error && { borderColor: color.red }, props.style]}
        />
        <Problem>{error}</Problem>
      </View>
    );
  },
);

export const Bullets = ({ items, icon = 'circle-small' }: { items: string[]; icon?: IconName }) => (
  <View style={{ gap: 10 }}>
    {items.map((item) => (
      <View key={item} style={{ flexDirection: 'row', gap: 8 }}>
        <Icon name={icon} size={24} color={color.rose} />
        <Body style={{ flex: 1 }}>{item}</Body>
      </View>
    ))}
  </View>
);

/** The large Exit button that every inner screen has. */
function ExitButton() {
  const { lock, t } = useApp();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t.exit} onPress={lock} hitSlop={8}
      style={({ pressed }) => [styles.exit, pressed && { opacity: 0.8 }]}>
      <Icon name="exit-to-app" size={26} color={color.white} />
      <RNText style={styles.exitText}>{t.exit}</RNText>
    </Pressable>
  );
}

/** Page frame. `cover` replaces the page but leaves Exit in reach. */
export function Screen({ title, back = true, children, cover, footer, scroll = true }: {
  title?: string; back?: boolean; children: ReactNode; cover?: ReactNode; footer?: ReactNode; scroll?: boolean;
}) {
  const { t } = useApp();
  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.header}>
        {back && (
          <Pressable accessibilityRole="button" accessibilityLabel={t.back} onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} style={styles.back}>
            <Icon name="arrow-left" size={28} color={color.plum} />
          </Pressable>
        )}
        <RNText accessibilityRole="header" numberOfLines={2} style={styles.headerTitle}>{title}</RNText>
        <ExitButton />
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        {cover ? <View style={styles.cover}>{cover}</View> : (
          <>
            {scroll
              ? <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">{children}</ScrollView>
              : <View style={{ flex: 1 }}>{children}</View>}
            {footer}
          </>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export const Working = ({ label }: { label: string }) => (
  <View accessibilityLiveRegion="polite" style={{ alignItems: 'center', gap: 14, padding: 24 }}>
    <ActivityIndicator size="large" color={color.plum} />
    <Body style={{ textAlign: 'center' }}>{label}</Body>
  </View>
);

const styles = StyleSheet.create({
  body: { fontSize: 18, lineHeight: 27, color: color.text },
  title: { fontSize: 26, lineHeight: 36, fontWeight: '700', color: color.plumDark },
  note: { fontSize: 16, lineHeight: 24, color: color.soft },
  problem: { fontSize: 16, lineHeight: 24, color: color.red, fontWeight: '600' },
  button: { minHeight: 58, borderRadius: radius, paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  buttonSoft: { borderWidth: 1.5, borderColor: '#B79ABF' },
  buttonText: { fontSize: 19, lineHeight: 27, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  card: { backgroundColor: color.card, borderRadius: radius, borderWidth: 1, borderColor: color.line, padding: 18, gap: 12 },
  cardSoft: { backgroundColor: color.lavender, borderColor: color.lavender },
  cardDanger: { backgroundColor: '#FDECEC', borderColor: color.red },
  input: { minHeight: 56, borderRadius: 14, borderWidth: 1.5, borderColor: '#9C7F97', backgroundColor: color.white, paddingHorizontal: 14, paddingVertical: 10, fontSize: 18, color: color.text },
  inputLong: { minHeight: 150, textAlignVertical: 'top' },
  page: { flex: 1, backgroundColor: color.page },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8 },
  back: { width: 48, height: 52, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 20, lineHeight: 28, fontWeight: '700', color: color.plumDark },
  exit: { minHeight: 52, borderRadius: 26, backgroundColor: color.plumDark, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 8 },
  exitText: { color: color.white, fontSize: 19, fontWeight: '800' },
  content: { padding: 18, gap: 16, paddingBottom: 40 },
  cover: { flex: 1, justifyContent: 'center', padding: 22, gap: 16 },
});
