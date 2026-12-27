import { Redirect, router } from 'expo-router';
import { useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CalculatorFace, useTone } from '@/components/calculator-face';
import { SafeArea } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { calculatorName } from '@/lib/looks';
import { EMPTY, possiblePin, press, type Key } from '@/lib/calculator';

export default function Calculator() {
  const { ready, tryUnlock, look } = useApp();
  const [state, setState] = useState(EMPTY);
  const latest = useRef(state);
  const tone = useTone();
  const system = useColorScheme();
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();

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

  if (ready === null) return <View style={{ flex: 1, backgroundColor: tone.page }} />;
  if (!ready) return <Redirect href="/welcome" />;

  return (
    <SafeArea style={{ alignItems: 'center', backgroundColor: tone.page }}>
      <StatusBar style={system === 'dark' ? 'light' : 'dark'} />
      <View style={{ flex: 1, width: '100%', maxWidth: width > height ? 720 : 520 }}>
        <CalculatorFace name={calculatorName(look)} state={state} onKey={onKey} height={height - inset.top - inset.bottom} />
      </View>
    </SafeArea>
  );
}
