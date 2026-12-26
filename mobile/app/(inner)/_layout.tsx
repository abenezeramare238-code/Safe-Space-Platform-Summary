import { Redirect, Stack, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { useTone } from '@/components/calculator-face';
import { useApp } from '@/lib/app-state';
import { usePrivateScreen } from '@/lib/private-screen';
import { forget, visit } from '@/lib/trail';

/** Guards every private screen. A link or the Back button cannot open them without the PIN. */
export default function InnerLayout() {
  const { unlocked } = useApp();
  const path = usePathname();
  useEffect(() => { if (unlocked) visit(path); else forget(); }, [path, unlocked]);
  // Also makes the preview in Android's recent-apps list blank.
  usePrivateScreen();
  const tone = useTone();
  // iOS takes its app-switcher picture while the app is "inactive".
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const subscription = AppState.addEventListener('change', (state) => setCovered(state !== 'active'));
    return () => subscription.remove();
  }, []);

  if (!unlocked) return <Redirect href="/" />;
  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false, animation: 'none' }} />
      {covered && <View style={[StyleSheet.absoluteFill, { backgroundColor: tone.page }]} />}
    </View>
  );
}
