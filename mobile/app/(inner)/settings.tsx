import { useState } from 'react';
import { PinPad } from '@/components/pin-pad';
import { Body, Bullets, Button, Card, Note, Problem, Screen, Title } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { isGuessable } from '@/lib/pin-rules';
import * as store from '@/lib/store';
import { LANGUAGES } from '@/lib/strings';

type View = 'list' | 'current' | 'new' | 'again' | 'chat' | 'codes';

export default function Settings() {
  const { t, language, setLanguage, changePin, forgetCases, cases } = useApp();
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
  } else if (view !== 'list') {
    cover = (
      <>
        <Title>{view === 'chat' ? t.clearChatAsk : t.clearCodesAsk}</Title>
        <Button kind="danger" icon="delete" label={t.delete} onPress={onErase} />
        <Button kind="soft" label={t.cancel} onPress={() => go('list')} />
      </>
    );
  }

  return (
    <Screen title={t.settings} cover={cover}>
      {done && <Card tone="soft"><Body style={{ fontWeight: '700' }}>{done}</Body></Card>}
      <Card>
        <Body style={{ fontWeight: '700' }}>{t.language}</Body>
        {LANGUAGES.map(([code, name]) => (
          <Button key={code} kind={code === language ? 'main' : 'soft'} icon={code === language ? 'check' : undefined} label={name} onPress={() => setLanguage(code)} />
        ))}
      </Card>
      <Card>
        <Button icon="lock-reset" label={t.changePin} onPress={() => go('current')} />
        {cases.length > 0 && <Note>{t.pinCaseNote}</Note>}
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
