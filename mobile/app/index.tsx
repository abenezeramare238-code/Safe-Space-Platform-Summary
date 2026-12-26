import { Redirect, router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '@/lib/app-state';
import { EMPTY, format, history, possiblePin, press, type Key } from '@/lib/calculator';

const ROWS: Key[][] = [
  ['AC', '±', '%', '÷'],
  ['7', '8', '9', '×'],
  ['4', '5', '6', '−'],
  ['1', '2', '3', '+'],
  ['0', '.', '⌫', '='],
];
const NAMES: Partial<Record<Key, string>> = {
  AC: 'Clear', '±': 'Plus minus', '÷': 'Divide', '×': 'Multiply', '−': 'Minus', '+': 'Plus', '⌫': 'Delete', '=': 'Equals', '.': 'Point',
};

export default function Calculator() {
  const { ready, tryUnlock } = useApp();
  const [state, setState] = useState(EMPTY);
  const latest = useRef(state);

  function onKey(key: Key) {
    const pin = key === '=' ? possiblePin(latest.current) : null;
    // The sum is always worked out first, so a wrong PIN looks like any other sum.
    latest.current = press(latest.current, key);
    setState(latest.current);
    if (pin) {
      setTimeout(() => void tryUnlock(pin).then((open) => {
        if (!open) return;
        latest.current = EMPTY;
        setState(EMPTY);
        router.replace('/home');
      }), 0);
    }
  }

  if (ready === null) return <View style={styles.page} />;
  if (!ready) return <Redirect href="/welcome" />;

  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.display}>
        <Text style={styles.past} numberOfLines={1}>{history(state)}</Text>
        <Text style={styles.now} numberOfLines={1} adjustsFontSizeToFit>{format(state.entry) || format(state.tokens.at(-2) ?? '0')}</Text>
      </View>
      <View style={styles.keys}>
        {ROWS.map((row) => (
          <View key={row[0]} style={styles.row}>
            {row.map((key) => (
              <Pressable key={key} accessibilityRole="button" accessibilityLabel={NAMES[key] ?? key} onPress={() => onKey(key)}
                style={({ pressed }) => [styles.key, '÷×−+'.includes(key) && styles.operator, key === '=' && styles.equals, pressed && styles.pressed]}>
                <Text style={[styles.label, key === '=' && { color: '#FFFFFF' }]}>{key}</Text>
              </Pressable>
            ))}
          </View>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F2F2F2' },
  display: { flex: 1, justifyContent: 'flex-end', alignItems: 'flex-end', padding: 24 },
  past: { fontSize: 22, color: '#666666', minHeight: 30 },
  now: { fontSize: 60, color: '#1F1F1F', fontWeight: '300' },
  keys: { padding: 10, gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  key: { flex: 1, height: 72, borderRadius: 8, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  operator: { backgroundColor: '#DDDDDD' },
  equals: { backgroundColor: '#4A4D52' },
  pressed: { opacity: 0.6 },
  label: { fontSize: 28, color: '#1F1F1F' },
});
