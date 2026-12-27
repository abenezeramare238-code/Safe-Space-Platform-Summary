import * as Location from 'expo-location';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { LookPicker } from '@/components/look-picker';
import { PinPad } from '@/components/pin-pad';
import { Tutorial } from '@/components/tutorial';
import { Backdrop, Body, Bullets, Button, Card, Choices, Icon, Problem, SafeArea, Title } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { SmsBlocked } from '@/components/sms-blocked';
import { canAutoSms } from '@/lib/auto-sms';
import { canChangeIcon } from '@/lib/looks';
import { isGuessable } from '@/lib/pin-rules';
import { LANGUAGES } from '@/lib/strings';
import { useTheme } from '@/lib/theme';

type Step = 'welcome' | 'tour' | 'pin' | 'again' | 'look' | 'location' | 'sms' | 'how';

/** Shown once, on first launch. */
export default function Welcome() {
  const { t, ready, language, setLanguage, completeSetup, look, setLook, autoSms, smsBlocked, setAutoSms } = useApp();
  const { color } = useTheme();
  const [step, setStep] = useState<Step>('welcome');
  const [first, setFirst] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // She allowed it, here or in the phone's settings.
  useEffect(() => { if (autoSms) setStep((now) => (now === 'sms' ? 'how' : now)); }, [autoSms]);

  if (ready) return <Redirect href="/" />;

  function choose(pin: string) {
    if (isGuessable(pin)) return setProblem(t.pinWeak);
    setProblem(null);
    setFirst(pin);
    setStep('again');
  }
  function confirm(pin: string) {
    if (pin === first) { setProblem(null); return setStep('look'); }
    setProblem(t.pinDifferent);
    setFirst('');
    setStep('pin');
  }
  async function location(ask: boolean) {
    setBusy(true);
    if (ask) await Location.requestForegroundPermissionsAsync().catch(() => undefined);
    setBusy(false);
    setStep(canAutoSms ? 'sms' : 'how');
  }
  async function sms(allow: boolean) {
    setBusy(true);
    await setAutoSms(allow);
    setBusy(false);
    if (!allow) setStep('how');
  }
  async function finish() {
    setBusy(true);
    router.replace('/');
    await completeSetup(first);
  }

  return (
    <Backdrop>
    <SafeArea>
      <ScrollView key={step} contentContainerStyle={{ padding: 22, gap: 18, flexGrow: 1, width: '100%', maxWidth: 620, alignSelf: 'center' }}>
        {step === 'welcome' && (
          <>
            <Choices options={LANGUAGES} value={language} onChange={setLanguage} />
            <Title>{t.welcomeTitle}</Title>
            <Body>{t.welcomeBody}</Body>
            <Card>
              <Body style={{ fontWeight: '700' }}>{t.privacyTitle}</Body>
              <Bullets items={t.privacy} icon="shield-check" />
            </Card>
            <Card tone="soft">
              <Body style={{ fontWeight: '700' }}>{t.forgetTitle}</Body>
              <Body style={{ color: color.onFoam }}>{t.forgetBody}</Body>
            </Card>
            <Button label={t.agree} onPress={() => setStep('pin')} />
            <Button kind="soft" icon="play-circle-outline" label={t.tourTitle} onPress={() => setStep('tour')} />
          </>
        )}
        {step === 'tour' && <Tutorial onDone={() => setStep('pin')} />}
        {(step === 'pin' || step === 'again') && (
          <>
            <Title>{step === 'pin' ? t.pinTitle : t.pinAgain}</Title>
            <Body>{t.pinBody}</Body>
            <Problem>{problem}</Problem>
            <PinPad key={step} onDone={step === 'pin' ? choose : confirm} />
          </>
        )}
        {step === 'look' && (
          <>
            <Title>{t.lookTitle}</Title>
            <Body>{t.lookAbout}</Body>
            <LookPicker value={look} onChange={setLook} />
            <Button label={t.next} onPress={() => setStep('location')} />
          </>
        )}
        {step === 'location' && (
          <View style={{ flex: 1, justifyContent: 'center', gap: 18 }}>
            <Icon name="map-marker-radius" size={64} color={color.brand} />
            <Title>{t.locationTitle}</Title>
            <Body>{t.locationBody}</Body>
            <Button label={t.locationAllow} busy={busy} onPress={() => location(true)} />
            <Button kind="soft" label={t.locationSkip} disabled={busy} onPress={() => location(false)} />
          </View>
        )}
        {step === 'sms' && (
          <View style={{ flex: 1, justifyContent: 'center', gap: 18 }}>
            <Icon name="message-alert" size={64} color={color.brand} />
            <Title>{t.autoSmsTitle}</Title>
            <Body>{t.autoSmsBody}</Body>
            <Card tone="soft"><Body style={{ color: color.onFoam }}>{t.autoSmsSeen}</Body></Card>
            {smsBlocked && <SmsBlocked />}
            <Button kind={smsBlocked ? 'soft' : 'main'} label={t.autoSmsAllow} busy={busy} onPress={() => sms(true)} />
            <Button kind="soft" label={t.autoSmsSkip} disabled={busy} onPress={() => sms(false)} />
          </View>
        )}
        {step === 'how' && (
          <View style={{ flex: 1, justifyContent: 'center', gap: 18 }}>
            <Icon name="calculator" size={64} color={color.brand} />
            <Title>{t.howTitle}</Title>
            <Body>{t.howBody}</Body>
            {canChangeIcon && <Body>{t.lookClose}</Body>}
            <Button label={t.openCalculator} busy={busy} onPress={finish} />
          </View>
        )}
      </ScrollView>
    </SafeArea>
    </Backdrop>
  );
}
