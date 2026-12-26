import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Icon } from '@/components/ui';
import { ease, lift, themed, useTheme, type Touch } from '@/lib/theme';

const ROWS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['', '0', '⌫']];

/** Large number pad. It never opens the phone's keyboard, which could remember the PIN. */
export function PinPad({ onDone }: { onDone: (pin: string) => void }) {
  const styles = useStyles();
  const { color } = useTheme();
  const [pin, setPin] = useState('');
  function press(key: string) {
    if (key === '⌫') return setPin(pin.slice(0, -1));
    const next = pin + key;
    if (next.length < 6) return setPin(next);
    setPin('');
    onDone(next);
  }
  return (
    <View style={{ gap: 24 }}>
      <View accessible accessibilityLabel={`${pin.length} / 6`} style={styles.dots}>
        {[0, 1, 2, 3, 4, 5].map((i) => <View key={i} style={[styles.dot, i < pin.length && styles.dotOn]} />)}
      </View>
      <View style={styles.grid}>
        {ROWS.map((row) => (
          <View key={row[1]} style={styles.row}>
            {row.map((key) => key === '' ? <View key="none" style={styles.key} /> : (
              <Pressable key={key} accessibilityRole="button" accessibilityLabel={key === '⌫' ? 'Delete' : key} onPress={() => press(key)}
                style={(touch: Touch) => [styles.key, styles.keyFace, ease, (touch.pressed || touch.hovered) && { backgroundColor: color.foam }, touch.focused && { borderColor: color.brand }, lift(color, touch)]}>
                {key === '⌫' ? <Icon name="backspace-outline" size={28} color={color.text} /> : <Text style={styles.digit}>{key}</Text>}
              </Pressable>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const useStyles = themed((color) => ({
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 16 },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: color.brand },
  dotOn: { backgroundColor: color.brand },
  grid: { gap: 10, width: '100%', maxWidth: 340, alignSelf: 'center' },
  row: { flexDirection: 'row', gap: 10 },
  key: { flex: 1, height: 66, alignItems: 'center', justifyContent: 'center' },
  keyFace: { borderRadius: 16, borderWidth: 2, borderColor: color.line, backgroundColor: color.card },
  digit: { fontSize: 30, fontWeight: '600', color: color.text },
}));
