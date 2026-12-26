import { Redirect, Stack } from 'expo-router';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { useApp } from '@/lib/app-state';

/** Guards every private screen. A link or the Back button cannot open them without the PIN. */
export default function InnerLayout() {
  const { unlocked } = useApp();
  // Also makes the preview in Android's recent-apps list blank.
  usePreventScreenCapture();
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
      {covered && <View style={[StyleSheet.absoluteFill, { backgroundColor: '#F2F2F2' }]} />}
    </View>
  );
}
