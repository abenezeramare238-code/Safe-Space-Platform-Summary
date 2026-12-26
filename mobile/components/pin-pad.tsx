import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/ui';
import { color } from '@/lib/theme';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

/** Large number pad. It never opens the phone's keyboard, which could remember the PIN. */
export function PinPad({ onDone }: { onDone: (pin: string) => void }) {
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
        {KEYS.map((key, i) => key === '' ? <View key={i} style={styles.key} /> : (
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={key === '⌫' ? 'Delete' : key} onPress={() => press(key)}
            style={({ pressed }) => [styles.key, styles.keyFace, pressed && { backgroundColor: color.line }]}>
            {key === '⌫' ? <Icon name="backspace-outline" size={28} color={color.plum} /> : <Text style={styles.digit}>{key}</Text>}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 16 },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: color.plum },
  dotOn: { backgroundColor: color.plum },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, maxWidth: 330, alignSelf: 'center' },
  key: { width: 96, height: 68, alignItems: 'center', justifyContent: 'center' },
  keyFace: { borderRadius: 20, backgroundColor: color.lavender },
  digit: { fontSize: 30, fontWeight: '600', color: color.plumDark },
});
