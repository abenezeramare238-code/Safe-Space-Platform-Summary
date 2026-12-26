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

const useStyles = themed((color) => ({
  box: { borderRadius: radius, borderWidth: 2, borderColor: color.line, backgroundColor: color.card, overflow: 'hidden' },
  head: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderWidth: 2, borderRadius: radius - 2 },
  icon: { width: 46, height: 46, borderRadius: 23, backgroundColor: color.foam, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 19, lineHeight: 27, fontWeight: '700', color: color.text },
  sub: { fontSize: 15, lineHeight: 22, color: color.soft },
  inside: { gap: 14, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 18 },
}));
