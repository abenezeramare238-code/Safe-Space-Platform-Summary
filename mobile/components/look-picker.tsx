import { Image, Pressable, Text, View } from 'react-native';
import { Body, Icon, Note } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { PICTURES } from '@/lib/look-pictures';
import { canChangeIcon, KINDS, kindOf, lookFor, nameIn, type Look } from '@/lib/looks';
import { ease, lift, themed, useTheme, type Touch } from '@/lib/theme';

/** First what the app looks like, then the names and icons that belong to it. */
export function LookPicker({ value, onChange }: { value: Look; onChange: (look: Look) => void }) {
  const { t, language } = useApp();
  const styles = useStyles();
  const { color } = useTheme();
  const kind = kindOf(value);
  return (
    <View style={{ gap: 12 }}>
      <View accessibilityRole="radiogroup" accessibilityLabel={t.lookKind} style={styles.kinds}>
        {KINDS.map((k) => {
          const on = k === kind;
          const label = nameIn(k, language).label;
          return (
            <Pressable key={k.id} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={label}
              onPress={() => { if (!on) onChange(lookFor(k, language)); }}
              style={(touch: Touch) => [styles.kind, ease, on && styles.kindOn, touch.focused && { borderColor: color.text }, lift(color, touch)]}>
              <Image source={PICTURES[on ? value.icon : k.icons[0].id]} style={{ width: 52, height: 52 }} />
              <Text numberOfLines={2} style={[styles.kindText, on && { color: color.onFoam, fontWeight: '700' }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Body style={{ fontWeight: '700' }}>{t.lookName}</Body>
      <View accessibilityRole="radiogroup" accessibilityLabel={t.lookName} style={styles.row}>
        {kind.names.map(({ id, label }) => {
          const on = value.name === id;
          return (
            <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${t.lookName}: ${label}`}
              onPress={() => onChange({ ...value, name: id })} style={(touch: Touch) => [styles.name, ease, on && styles.nameOn, touch.focused && { borderColor: color.text }, lift(color, touch)]}>
              {on && <Icon name="check" size={18} color={color.onBrand} />}
              <Text style={[styles.nameText, on && { color: color.onBrand }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Body style={{ fontWeight: '700' }}>{t.lookIcon}</Body>
      <View accessibilityRole="radiogroup" accessibilityLabel={t.lookIcon} style={styles.row}>
        {kind.icons.map(({ id }, i) => (
          <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: value.icon === id }} accessibilityLabel={`${t.lookIcon} ${i + 1}`}
            onPress={() => onChange({ ...value, icon: id })} style={(touch: Touch) => [styles.icon, ease, value.icon === id && styles.iconOn, touch.focused && { borderColor: color.text }, lift(color, touch)]}>
            <Image source={PICTURES[id]} style={{ width: 58, height: 58 }} />
          </Pressable>
        ))}
      </View>
      {!canChangeIcon && <Note>{t.lookLimited}</Note>}
    </View>
  );
}

const useStyles = themed((color) => ({
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kind: { flexGrow: 1, flexBasis: '30%', maxWidth: 150, minHeight: 98, alignItems: 'center', gap: 4, borderRadius: 16, borderWidth: 2, borderColor: color.line, backgroundColor: color.card, paddingHorizontal: 4, paddingVertical: 9 },
  kindOn: { borderColor: color.brand, backgroundColor: color.foam },
  kindText: { fontSize: 14, lineHeight: 20, textAlign: 'center', color: color.text },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  name: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 14, borderWidth: 2, borderColor: color.control, backgroundColor: color.card, paddingHorizontal: 14, paddingVertical: 6 },
  nameOn: { backgroundColor: color.brand, borderColor: color.brand },
  nameText: { fontSize: 16, lineHeight: 24, fontWeight: '600', color: color.text },
  icon: { padding: 5, borderRadius: 19, borderWidth: 3, borderColor: 'transparent' },
  iconOn: { borderColor: color.brand },
}));
