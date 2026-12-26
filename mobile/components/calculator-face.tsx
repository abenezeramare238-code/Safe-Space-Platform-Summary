import { Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { format, history, type CalcState, type Key } from '@/lib/calculator';
import { ease, type Touch } from '@/lib/theme';

const ROWS: Key[][] = [
  ['AC', '±', '%', '÷'],
  ['7', '8', '9', '×'],
  ['4', '5', '6', '−'],
  ['1', '2', '3', '+'],
  ['0', '.', '⌫', '='],
];
const NAMES: Partial<Record<Key, string>> = {
  AC: 'Clear', '±': 'Plus minus', '%': 'Percent', '÷': 'Divide', '×': 'Multiply', '−': 'Minus', '+': 'Plus', '⌫': 'Delete', '=': 'Equals', '.': 'Point',
};

// Plain greys on purpose, and it follows the phone's own light or dark setting.
// Nothing here may hint at the colours of the app behind it.
const TONES = {
  light: { page: '#F3F3F4', key: '#FFFFFF', tool: '#DFE0E3', operator: '#CBD3E1', equals: '#3C4A66', ink: '#1C1D20', past: '#5E6066', onEquals: '#FFFFFF' },
  dark: { page: '#17181A', key: '#2B2D31', tool: '#3C3F45', operator: '#46526B', equals: '#A9B9DA', ink: '#F4F4F5', past: '#A7A9AF', onEquals: '#17181A' },
};
export const useTone = () => TONES[useColorScheme() === 'dark' ? 'dark' : 'light'];

const compactName = (height: number) => (height < 420 ? 14 : 17);

/** Display and keys. `height` is the space available, so that it fits any phone, also on its side. */
export function CalculatorFace({ state, onKey, height, padding = 12, name }: { name?: string; state: CalcState; onKey: (key: Key) => void; height: number; padding?: number }) {
  const tone = useTone();
  const gap = 8;
  const key = Math.max(34, Math.min(92, ((height - 2 * padding) * 0.74) / 5 - gap));
  const compact = height < 420;
  const face = (k: Key) => (k === '=' ? tone.equals : '÷×−+'.includes(k) ? tone.operator : ['AC', '±', '%', '⌫'].includes(k) ? tone.tool : tone.key);
  return (
    <View style={{ flex: 1, justifyContent: 'flex-end', gap, padding, backgroundColor: tone.page }}>
      {name && <Text style={{ position: 'absolute', left: 20, top: 10, fontSize: compactName(height), color: tone.past }}>{name}</Text>}
      <View style={{ alignItems: 'flex-end', paddingHorizontal: 10 }}>
        <Text style={{ fontSize: compact ? 15 : 22, minHeight: compact ? 18 : 30, color: tone.past }} numberOfLines={1}>{history(state)}</Text>
        <Text style={{ fontSize: compact ? 34 : 60, color: tone.ink, fontWeight: '300' }} numberOfLines={1} adjustsFontSizeToFit>
          {format(state.entry) || format(state.tokens.at(-2) ?? '0')}
        </Text>
      </View>
      {ROWS.map((row) => (
        <View key={row[0]} style={{ flexDirection: 'row', gap }}>
          {row.map((k) => (
            <Pressable key={k} accessibilityRole="button" accessibilityLabel={NAMES[k] ?? k} onPress={() => onKey(k)}
              style={({ pressed, hovered }: Touch) => [styles.key, ease, { height: key, backgroundColor: face(k), opacity: pressed ? 0.6 : hovered ? 0.85 : 1 }]}>
              <Text allowFontScaling={false} style={{ fontSize: Math.min(30, key * 0.45), color: k === '=' ? tone.onEquals : tone.ink }}>{k}</Text>
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ key: { flex: 1, borderRadius: 14, alignItems: 'center', justifyContent: 'center' } });
