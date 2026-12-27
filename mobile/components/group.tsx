import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Icon, type IconName } from '@/components/ui';
import { ease, radius, themed, useTheme, type Touch } from '@/lib/theme';

/** A heading that opens and closes its contents on the same page. */
export function Group({ icon, title, sub, open, onPress, children }: {
  icon: IconName; title: string; sub?: string; open: boolean; onPress: () => void; children: ReactNode;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <View style={[styles.box, open && { borderColor: color.brand }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={sub ? `${title}. ${sub}` : title} accessibilityState={{ expanded: open }} onPress={onPress}
        style={(touch: Touch) => [styles.head, ease, { backgroundColor: touch.hovered || touch.pressed ? color.raised : 'transparent', borderColor: touch.focused ? color.brand : 'transparent' }]}>
        <View style={styles.icon}><Icon name={icon} size={25} color={color.onFoam} /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{title}</Text>
          {!!sub && <Text style={styles.sub}>{sub}</Text>}
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={28} color={color.soft} />
      </Pressable>
      {open && <View style={styles.inside}>{children}</View>}
    </View>
  );
}

/** One line in an open group. It leads somewhere, so it ends with an arrow. */
export function Row({ icon, label, onPress, disabled = false }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean }) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={(touch: Touch) => [styles.row, ease, { opacity: disabled ? 0.45 : 1, backgroundColor: touch.hovered || touch.pressed ? color.foam : color.raised, borderColor: touch.focused ? color.brand : color.line }]}>
      <Icon name={icon} size={23} color={color.brand} />
      <Text style={styles.rowText}>{label}</Text>
      <Icon name="chevron-right" size={24} color={color.soft} />
    </Pressable>
  );
}

/** Something that is on or off. */
export function Toggle({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress}
      style={(touch: Touch) => [styles.row, ease, { backgroundColor: touch.hovered || touch.pressed ? color.foam : color.raised, borderColor: touch.focused ? color.brand : color.line }]}>
      <Text style={styles.rowText}>{label}</Text>
      <View style={[styles.track, { alignItems: on ? 'flex-end' : 'flex-start', backgroundColor: on ? color.brand : color.card, borderColor: on ? color.brand : color.control }]}>
        <View style={[styles.knob, { backgroundColor: on ? color.onBrand : color.control }]} />
      </View>
    </Pressable>
  );
}

const useStyles = themed((color) => ({
  box: { borderRadius: radius, borderWidth: 2, borderColor: color.line, backgroundColor: color.card, overflow: 'hidden' },
  head: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderWidth: 2, borderRadius: radius - 2 },
  icon: { width: 46, height: 46, borderRadius: 23, backgroundColor: color.foam, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 19, lineHeight: 27, fontWeight: '700', color: color.text },
  sub: { fontSize: 15, lineHeight: 22, color: color.soft },
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8 },
  rowText: { flex: 1, fontSize: 17, lineHeight: 25, fontWeight: '600', color: color.text },
  track: { width: 52, height: 30, borderRadius: 15, borderWidth: 2, padding: 3, justifyContent: 'center' },
  knob: { width: 20, height: 20, borderRadius: 10 },
  inside: { gap: 10, paddingHorizontal: 14, paddingTop: 4, paddingBottom: 16 },
}));
