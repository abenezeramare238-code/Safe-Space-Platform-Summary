import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '@/lib/app-state';
import { ease, lift, radius, themed, useTheme, type Touch } from '@/lib/theme';

/** A card over the page. It opens below the top bar, so Exit always stays in reach. */
export function Popup({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useApp();
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(6,22,26,0.55)' }]}>
      <ScrollView contentContainerStyle={styles.middle} keyboardShouldPersistTaps="handled">
        <Pressable accessible={false} tabIndex={-1} onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={styles.card}>
          <View style={styles.head}>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t.close} onPress={onClose} style={(touch: Touch) => [styles.close, ease, touch.focused && { borderColor: color.brand }, lift(color, touch)]}>
              <MaterialCommunityIcons aria-hidden name="close" size={24} color={color.text} />
            </Pressable>
          </View>
          {children}
        </View>
      </ScrollView>
    </View>
  );
}

const useStyles = themed((color) => ({
  middle: { flexGrow: 1, justifyContent: 'center', padding: 14 },
  card: { width: '100%', maxWidth: 560, alignSelf: 'center', gap: 14, padding: 18, borderRadius: radius + 4, borderWidth: 1, borderColor: color.line, backgroundColor: color.card },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontSize: 23, lineHeight: 32, fontWeight: '700', color: color.text },
  close: { width: 48, height: 48, borderRadius: 14, borderWidth: 2, borderColor: color.line, alignItems: 'center', justifyContent: 'center' },
}));
