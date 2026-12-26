import { router } from 'expo-router';
import { useState } from 'react';
import { LookPicker } from '@/components/look-picker';
import { PinPad } from '@/components/pin-pad';
import { Body, Bullets, Button, Card, Choices, Note, Problem, Screen, Title } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { canAutoSms } from '@/lib/auto-sms';
import { canChangeIcon } from '@/lib/looks';
import { isGuessable } from '@/lib/pin-rules';
import * as store from '@/lib/store';
import { LANGUAGES } from '@/lib/strings';
import { useTheme } from '@/lib/theme';

type View = 'list' | 'current' | 'new' | 'again' | 'chat' | 'codes' | 'look';

export default function Settings() {
  const { t, language, setLanguage, changePin, forgetCases, cases, look, setLook, autoSms, setAutoSms } = useApp();
  const { appearance, setAppearance } = useTheme();
  const [draft, setDraft] = useState(look);
  const [view, setView] = useState<View>('list');
  const [next, setNext] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const go = (to: View, message: string | null = null) => { setProblem(message); setDone(null); setView(to); };

  async function onPin(pin: string) {
    if (view === 'current') return (await store.checkPin(pin)) ? go('new') : setProblem(t.pinWrong);
    if (view === 'new') {
      if (isGuessable(pin)) return setProblem(t.pinWeak);
      setNext(pin);
      return go('again');
    }
    if (pin !== next) return go('new', t.pinDifferent);
    await changePin(pin);
    go('list');
    setDone(t.pinChanged);
  }

  async function onErase() {
    if (view === 'chat') await store.erase('chat'); else await forgetCases();
    go('list');
    setDone(t.cleared);
  }

  async function onLook() {
    go('list');
    setDone(t.lookSaved);
    await setLook(draft).catch(() => undefined);
  }

  async function onAutoSms() {
    const on = await setAutoSms(!autoSms);
    setDone(on ? t.autoSmsTurnedOn : autoSms ? t.autoSmsTurnedOff : t.autoSmsDenied);
  }

  let cover;
  if (view === 'current' || view === 'new' || view === 'again') {
    cover = (
      <>
        <Title>{{ current: t.currentPin, new: t.newPin, again: t.pinAgain }[view]}</Title>
        <Problem>{problem}</Problem>
        <PinPad key={view} onDone={onPin} />
        <Button kind="soft" label={t.cancel} onPress={() => go('list')} />
      </>
    );
  } else if (view === 'look') {
    cover = (
      <>
        <Title>{t.lookTitle}</Title>
        <LookPicker value={draft} onChange={setDraft} />
        {canChangeIcon && <Note>{t.lookClose}</Note>}
        <Button label={t.lookSave} onPress={onLook} />
        <Button kind="soft" label={t.cancel} onPress={() => go('list')} />
      </>
    );
  } else if (view !== 'list') {
    cover = (
      <>
        <Title>{view === 'chat' ? t.clearChatAsk : t.clearCodesAsk}</Title>
        <Button icon="delete" label={t.delete} onPress={onErase} />
        <Button kind="soft" label={t.cancel} onPress={() => go('list')} />
      </>
    );
  }

  return (
    <Screen title={t.settings} cover={cover}>
      {done && <Card tone="soft"><Body style={{ fontWeight: '700' }}>{done}</Body></Card>}
      <Button kind="soft" icon="help-circle-outline" label={t.tourTitle} onPress={() => router.push('/tutorial')} />
      <Card>
        <Body style={{ fontWeight: '700' }}>{t.language}</Body>
        <Choices options={LANGUAGES} value={language} onChange={(next) => { setDone(null); setLanguage(next); }} />
      </Card>
      <Card>
        <Body style={{ fontWeight: '700' }}>{t.appearTitle}</Body>
        <Choices value={appearance} onChange={setAppearance} options={[['system', t.lookSystem, 'cellphone'], ['light', t.lookLight, 'weather-sunny'], ['dark', t.lookDark, 'weather-night']]} />
      </Card>
      <Card>
        <Button icon="lock-reset" label={t.changePin} onPress={() => go('current')} />
        {cases.length > 0 && <Note>{t.pinCaseNote}</Note>}
        <Button icon="palette-outline" label={t.lookSetting} onPress={() => { setDraft(look); go('look'); }} />
        {canAutoSms && (
          <>
            <Button kind="soft" icon={autoSms ? 'message-check-outline' : 'message-off-outline'} label={autoSms ? t.autoSmsOn : t.autoSmsOff} onPress={onAutoSms} />
            <Note>{t.autoSmsSeen}</Note>
          </>
        )}
        <Button kind="soft" icon="chat-remove-outline" label={t.clearChat} onPress={() => go('chat')} />
        {cases.length > 0 && <Button kind="soft" icon="folder-remove-outline" label={t.clearCodes} onPress={() => go('codes')} />}
      </Card>
      <Card>
        <Body style={{ fontWeight: '700' }}>{t.privacyTitle}</Body>
        <Bullets items={t.privacy} icon="shield-check" />
      </Card>
    </Screen>
  );
}
