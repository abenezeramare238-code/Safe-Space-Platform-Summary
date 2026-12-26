import { useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { CalculatorFace } from '@/components/calculator-face';
import { Body, Bullets, Button, Card, Choices, Note, Title, useTop } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { EMPTY, possiblePin, press, type Key } from '@/lib/calculator';
import { statusText } from '@/lib/strings';
import { useLayout, useTheme } from '@/lib/theme';

const PRACTICE = '250814';

function PracticeCalculator({ onPin }: { onPin?: () => void }) {
  const { color } = useTheme();
  const { small } = useLayout();
  const [state, setState] = useState(EMPTY);
  const latest = useRef(state);
  const height = small ? 330 : 380;
  function onKey(key: Key) {
    const right = key === '=' && possiblePin(latest.current) === PRACTICE;
    latest.current = press(latest.current, key);
    setState(latest.current);
    if (right) onPin?.();
  }
  return (
    <View style={{ height, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: color.line, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
      <CalculatorFace state={state} onKey={onKey} height={height} padding={10} />
    </View>
  );
}

/** Practice only. Nothing here sends, saves or unlocks anything. */
export function Tutorial({ onDone }: { onDone: () => void }) {
  const { t, language } = useApp();
  const { color } = useTheme();
  const [step, setStep] = useState(0);
  const [opened, setOpened] = useState(false);
  const [net, setNet] = useState<'on' | 'off'>('on');
  const [alarm, setAlarm] = useState<'idle' | 'asked' | 'sent'>('idle');
  const [answer, setAnswer] = useState<'yes' | 'no' | null>(null);
  const [checked, setChecked] = useState(false);
  useTop(step);

  const result = (text: string) => <Card tone="soft"><Body style={{ color: color.onFoam }}>{text}</Body></Card>;
  const steps: [string, string, ReactNode][] = [
    [t.tour1, t.tour1Body, <PracticeCalculator key="sum" />],
    [t.tour2, t.tour2Body, opened ? result(t.tour2Done) : <PracticeCalculator key="pin" onPin={() => setOpened(true)} />],
    [t.tour3, t.tour3Body, (
      <>
        <Choices value={net} onChange={(v) => { setNet(v); setAlarm('idle'); }} options={[['on', t.tourOnline, 'wifi'], ['off', t.tourOffline, 'wifi-off']]} />
        {alarm === 'asked' ? (
          <Card>
            <Body style={{ fontWeight: '700' }}>{t.confirmEmergency}</Body>
            <Button kind="sos" icon="alert" label={t.yes} onPress={() => setAlarm('sent')} />
            <Button kind="soft" label={t.no} onPress={() => setAlarm('idle')} />
          </Card>
        ) : <Button kind="sos" icon="alert" label={t.emergency} onPress={() => setAlarm('asked')} />}
        {alarm === 'sent' && result(net === 'on' ? t.tourOnlineResult : t.tourOfflineResult)}
      </>
    )],
    [t.tour4, t.tour4Body, (
      <Card>
        <Bullets items={t.before} icon="shield-account" />
        {answer ? <Body style={{ fontWeight: '700' }}>{answer === 'yes' ? t.tourAgreed : t.tourCancelled}</Body> : (
          <><Button label={t.next} onPress={() => setAnswer('yes')} /><Button kind="soft" label={t.cancel} onPress={() => setAnswer('no')} /></>
        )}
      </Card>
    )],
    [t.tour5, t.tour5Body, (
      <Card>
        <Note>{t.caseCode}</Note><Title>HW-DEMO</Title>
        {checked
          ? <><Body style={{ fontWeight: '700' }}>{statusText('In progress', language)[0]}</Body><Body>{statusText('In progress', language)[1]}</Body></>
          : <Button icon="magnify" label={t.check} onPress={() => setChecked(true)} />}
      </Card>
    )],
  ];
  const [title, text, demo] = steps[step];
  const last = step === steps.length - 1;
  return (
    <View style={{ gap: 16 }}>
      <View accessible accessibilityLabel={`${step + 1} / ${steps.length}`} style={{ flexDirection: 'row', gap: 6 }}>
        {steps.map((_, i) => <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i <= step ? color.brand : color.line }} />)}
      </View>
      <Title>{title}</Title>
      <Body>{text}</Body>
      {demo}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button style={{ flex: 1 }} kind="soft" label={step ? t.back : t.skip} onPress={() => (step ? setStep(step - 1) : onDone())} />
        <Button style={{ flex: 1 }} label={last ? t.done : t.next} onPress={() => (last ? onDone() : setStep(step + 1))} />
      </View>
      {step > 0 && !last && <Button kind="soft" label={t.skip} onPress={onDone} />}
    </View>
  );
}
