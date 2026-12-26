import { router } from 'expo-router';
import { useState } from 'react';
import { Linking } from 'react-native';
import { ContactList } from '@/components/contact-list';
import { Group } from '@/components/group';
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

type Section = 'support' | 'look' | 'storage' | 'sms';
type View = 'video' | 'list' | 'current' | 'new' | 'again' | 'chat' | 'codes' | 'look';

export default function Settings() {
  const { t, language, setLanguage, changePin, forgetCases, cases, look, setLook, autoSms, setAutoSms, settings } = useApp();
  const { appearance, setAppearance } = useTheme();
  const [draft, setDraft] = useState(look);
  const { color } = useTheme();
  const [open, setOpen] = useState<Section | null>(null);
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
        {view === 'current' && cases.length > 0 && <Note>{t.pinCaseNote}</Note>}
        <Problem>{problem}</Problem>
        <PinPad key={view} onDone={onPin} />
        <Button kind="soft" label={t.cancel} onPress={() => go('list')} />
      </>
    );
  } else if (view === 'video') {
    cover = (
      <>
        <Title>{t.tutorialAsk}</Title>
        <Body>{t.tutorialBody}</Body>
        <Button icon="play-circle-outline" label={t.tutorialOpen} onPress={() => { go('list'); void Linking.openURL(settings.tutorial_url!); }} />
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

  const toggle = (name: Section) => { setDone(null); setOpen(open === name ? null : name); };
  const heading = (text: string) => <Body style={{ fontWeight: '700' }}>{text}</Body>;

  return (
    <Screen title={t.settings} cover={cover} onBack={view === 'list' ? undefined : () => go('list')}>
      {done && <Card tone="soft"><Body style={{ fontWeight: '700', color: color.onFoam }}>{done}</Body></Card>}
      <Group icon="lifebuoy" title={t.supportTitle} sub={t.supportSub} open={open === 'support'} onPress={() => toggle('support')}>
        <Button kind="soft" icon="play-circle-outline" label={t.tourTitle} onPress={() => router.push('/tutorial')} />
        {settings.tutorial_url && <Button kind="soft" icon="youtube" label={t.watchVideo} onPress={() => go('video')} />}
        {heading(t.contactsTitle)}
        <ContactList />
        {heading(t.privacyTitle)}
        <Bullets items={t.privacy} icon="shield-check" />
      </Group>
      <Group icon="palette-outline" title={t.appearTitle} sub={t.appearSub} open={open === 'look'} onPress={() => toggle('look')}>
        {heading(t.language)}
        <Choices options={LANGUAGES} value={language} onChange={(next) => { setDone(null); setLanguage(next); }} />
        {heading(t.modeTitle)}
        <Choices value={appearance} onChange={setAppearance} options={[['system', t.lookSystem, 'cellphone'], ['light', t.lookLight, 'weather-sunny'], ['dark', t.lookDark, 'weather-night']]} />
        {heading(t.lookSetting)}
        <Button kind="soft" icon="apps" label={t.lookTitle} onPress={() => { setDraft(look); go('look'); }} />
      </Group>
      <Group icon="database-outline" title={t.storageTitle} sub={t.storageSub} open={open === 'storage'} onPress={() => toggle('storage')}>
        <Button kind="soft" icon="chat-remove-outline" label={t.clearChat} onPress={() => go('chat')} />
        <Button kind="soft" icon="folder-remove-outline" label={t.clearCodes} disabled={!cases.length} onPress={() => go('codes')} />
      </Group>
      {canAutoSms && (
        <Group icon="message-alert-outline" title={t.offlineSms} open={open === 'sms'} onPress={() => toggle('sms')}>
          <Button kind="soft" icon={autoSms ? 'message-check-outline' : 'message-off-outline'} label={autoSms ? t.autoSmsOn : t.autoSmsOff} onPress={onAutoSms} />
          <Note>{t.autoSmsSeen}</Note>
        </Group>
      )}
      <Button icon="lock-reset" label={t.changePin} onPress={() => go('current')} />
    </Screen>
  );
}
