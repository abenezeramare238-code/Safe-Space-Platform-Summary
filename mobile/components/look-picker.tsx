import { Image, Pressable, Text, View, type ImageSourcePropType } from 'react-native';
import { Body, Icon, Note } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { canChangeIcon, ICONS, NAMES, type Look } from '@/lib/looks';
import { ease, lift, themed, useTheme, type Touch } from '@/lib/theme';

const PICTURES: Record<string, ImageSourcePropType> = {
  gray: require('../assets/looks/gray.png'), blue: require('../assets/looks/blue.png'),
  green: require('../assets/looks/green.png'), orange: require('../assets/looks/orange.png'),
  percent: require('../assets/looks/percent.png'), signs: require('../assets/looks/signs.png'),
};

export function LookPicker({ value, onChange }: { value: Look; onChange: (look: Look) => void }) {
  const { t } = useApp();
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <View style={{ gap: 14 }}>
      <Body style={{ fontWeight: '700' }}>{t.lookName}</Body>
      <View accessibilityRole="radiogroup" style={styles.row}>
        {NAMES.map(({ id, label }) => {
          const on = value.name === id;
          return (
            <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={label}
              onPress={() => onChange({ ...value, name: id })} style={(touch: Touch) => [styles.name, ease, on && styles.nameOn, touch.focused && { borderColor: color.text }, lift(color, touch)]}>
              {on && <Icon name="check" size={20} color={color.onBrand} />}
              <Text style={[styles.nameText, on && { color: color.onBrand }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Body style={{ fontWeight: '700' }}>{t.lookIcon}</Body>
      <View accessibilityRole="radiogroup" style={styles.row}>
        {ICONS.map(({ id }, i) => (
          <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: value.icon === id }} accessibilityLabel={`${t.lookIcon} ${i + 1}`}
            onPress={() => onChange({ ...value, icon: id })} style={(touch: Touch) => [styles.icon, ease, value.icon === id && styles.iconOn, touch.focused && { borderColor: color.text }, lift(color, touch)]}>
            <Image source={PICTURES[id]} style={{ width: 68, height: 68 }} />
          </Pressable>
        ))}
      </View>
      {!canChangeIcon && <Note>{t.lookLimited}</Note>}
    </View>
  );
}

const useStyles = themed((color) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  name: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 14, borderWidth: 2, borderColor: color.control, backgroundColor: color.card, paddingHorizontal: 16, paddingVertical: 8 },
  nameOn: { backgroundColor: color.brand, borderColor: color.brand },
  nameText: { fontSize: 17, lineHeight: 25, fontWeight: '600', color: color.text },
  icon: { padding: 6, borderRadius: 22, borderWidth: 3, borderColor: 'transparent' },
  iconOn: { borderColor: color.brand },
}));
