import * as Location from 'expo-location';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PinPad } from '@/components/pin-pad';
import { Body, Bullets, Button, Card, Icon, Problem, Title } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { isGuessable } from '@/lib/pin-rules';
import { LANGUAGES } from '@/lib/strings';
import { color } from '@/lib/theme';

type Step = 'welcome' | 'pin' | 'again' | 'location' | 'how';

/** Shown once, on first launch. */
export default function Welcome() {
  const { t, ready, language, setLanguage, completeSetup } = useApp();
  const [step, setStep] = useState<Step>('welcome');
  const [first, setFirst] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (ready) return <Redirect href="/" />;

  function choose(pin: string) {
    if (isGuessable(pin)) return setProblem(t.pinWeak);
    setProblem(null);
    setFirst(pin);
    setStep('again');
  }
  function confirm(pin: string) {
    if (pin === first) { setProblem(null); return setStep('location'); }
    setProblem(t.pinDifferent);
    setFirst('');
    setStep('pin');
  }
  async function location(ask: boolean) {
    setBusy(true);
    if (ask) await Location.requestForegroundPermissionsAsync().catch(() => undefined);
    setBusy(false);
    setStep('how');
  }
  async function finish() {
    setBusy(true);
    await completeSetup(first);
    router.replace('/');
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.page }}>
      <ScrollView contentContainerStyle={{ padding: 22, gap: 18, flexGrow: 1 }}>
        {step === 'welcome' && (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {LANGUAGES.map(([code, name]) => (
                <Button key={code} kind={code === language ? 'main' : 'soft'} label={name} onPress={() => setLanguage(code)} />
              ))}
            </View>
            <Title>{t.welcomeTitle}</Title>
            <Body>{t.welcomeBody}</Body>
            <Card>
              <Body style={{ fontWeight: '700' }}>{t.privacyTitle}</Body>
              <Bullets items={t.privacy} icon="shield-check" />
            </Card>
            <Card tone="danger">
              <Body style={{ fontWeight: '700' }}>{t.forgetTitle}</Body>
              <Body>{t.forgetBody}</Body>
            </Card>
            <Button label={t.agree} onPress={() => setStep('pin')} />
          </>
        )}
        {(step === 'pin' || step === 'again') && (
          <>
            <Title>{step === 'pin' ? t.pinTitle : t.pinAgain}</Title>
            <Body>{t.pinBody}</Body>
            <Problem>{problem}</Problem>
            <PinPad key={step} onDone={step === 'pin' ? choose : confirm} />
          </>
        )}
        {step === 'location' && (
          <View style={{ flex: 1, justifyContent: 'center', gap: 18 }}>
            <Icon name="map-marker-radius" size={64} color={color.rose} />
            <Title>{t.locationTitle}</Title>
            <Body>{t.locationBody}</Body>
            <Button label={t.locationAllow} busy={busy} onPress={() => location(true)} />
            <Button kind="soft" label={t.locationSkip} disabled={busy} onPress={() => location(false)} />
          </View>
        )}
        {step === 'how' && (
          <View style={{ flex: 1, justifyContent: 'center', gap: 18 }}>
            <Icon name="calculator" size={64} color={color.rose} />
            <Title>{t.howTitle}</Title>
            <Body>{t.howBody}</Body>
            <Button label={t.openCalculator} busy={busy} onPress={finish} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
