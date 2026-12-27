import { router } from 'expo-router';
import { useState } from 'react';
import { Linking } from 'react-native';
import { ContactList } from '@/components/contact-list';
import { Group, Row, Toggle } from '@/components/group';
import { LookPicker } from '@/components/look-picker';
import { PinPad } from '@/components/pin-pad';
import { Popup } from '@/components/popup';
import { Body, Bullets, Button, Card, Choices, Note, Problem, Screen, Title } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { SmsBlocked } from '@/components/sms-blocked';
import { canAutoSms } from '@/lib/auto-sms';
import { canChangeIcon } from '@/lib/looks';
import { isGuessable } from '@/lib/pin-rules';
import * as store from '@/lib/store';
import { LANGUAGES } from '@/lib/strings';
import { useTheme } from '@/lib/theme';

type Section = 'support' | 'look' | 'storage' | 'sms' | 'lock';
/** Full pages: the PIN and the look. Small things open in a popup over the list. */
type View = 'list' | 'current' | 'new' | 'again' | 'look' | 'lock';
type Pop = 'contacts' | 'privacy' | 'video' | 'chat' | 'codes' | 'unlock';

export default function Settings() {
  const { t, language, setLanguage, changePin, forgetCases, cases, look, setLook, autoSms, smsBlocked, setAutoSms, settings, appLock, setAppLock } = useApp();
  const { appearance, setAppearance } = useTheme();
  const [draft, setDraft] = useState(look);
  const { color } = useTheme();
  const [open, setOpen] = useState<Section | null>(null);
  const [view, setView] = useState<View>('list');
  const [pop, setPop] = useState<Pop | null>(null);
  const [next, setNext] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const go = (to: View, message: string | null = null) => { setProblem(message); setDone(null); setView(to); };

  async function onPin(pin: string) {
    if (view === 'lock') {
      if (!(await store.checkPin(pin))) return setProblem(t.pinWrong);
      try { await setAppLock(!appLock); } catch { return setProblem(t.lockFailed); }
      go('list');
      return setDone(appLock ? t.lockTurnedOff : t.lockTurnedOn);
    }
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
    if (pop === 'chat') await store.erase('chat'); else await forgetCases();
    setPop(null);
    setDone(t.cleared);
  }

  async function onLook() {
    go('list');
    setDone(t.lookSaved);
    await setLook(draft).catch(() => undefined);
  }

  async function onAutoSms() {
    const on = await setAutoSms(!autoSms);
    setDone(on ? t.autoSmsTurnedOn : autoSms ? t.autoSmsTurnedOff : null); // when refused, <SmsBlocked> says what to do
  }

  let cover;
  if (view === 'current' || view === 'new' || view === 'again' || view === 'lock') {
    cover = (
      <>
        <Title>{{ lock: t.currentPin, current: t.currentPin, new: t.newPin, again: t.pinAgain }[view]}</Title>
        {view === 'current' && cases.length > 0 && <Note>{t.pinCaseNote}</Note>}
        <Problem>{problem}</Problem>
        <PinPad key={view} onDone={onPin} />
      </>
    );
  } else if (view === 'look') {
    cover = (
      <>
        <Title>{t.lookTitle}</Title>
        <Note>{t.lookAbout}</Note>
        <LookPicker value={draft} onChange={setDraft} />
        {canChangeIcon && <Note>{t.lookClose}</Note>}
        <Button label={t.lookSave} onPress={onLook} />
      </>
    );
  }

  const close = () => setPop(null);
  const popup = pop && (
    <Popup title={{ contacts: t.contactsTitle, privacy: t.privacyTitle, video: t.watchVideo, chat: t.clearChat, codes: t.clearCodes, unlock: t.lockOffAsk }[pop]} onClose={close}>
      {pop === 'contacts' && <ContactList />}
      {pop === 'privacy' && <Bullets items={t.privacy} icon="shield-check" />}
      {pop === 'video' && (
        <>
          <Body>{t.tutorialBody}</Body>
          <Button icon="play-circle-outline" label={t.tutorialOpen} onPress={() => { close(); void Linking.openURL(settings.tutorial_url!); }} />
        </>
      )}
      {pop === 'unlock' && (
        <>
          <Body>{t.lockOffWarning}</Body>
          <Button kind="soft" icon="lock-open-variant-outline" label={t.lockTurnOff} onPress={() => { close(); go('lock'); }} />
          <Button label={t.cancel} onPress={close} />
        </>
      )}
      {(pop === 'chat' || pop === 'codes') && (
        <>
          <Body>{pop === 'chat' ? t.clearChatAsk : t.clearCodesAsk}</Body>
          <Button icon="delete" label={t.delete} onPress={onErase} />
          <Button kind="soft" label={t.cancel} onPress={close} />
        </>
      )}
    </Popup>
  );
  const show = (name: Pop) => { setDone(null); setPop(name); };

  const toggle = (name: Section) => { setDone(null); setOpen(open === name ? null : name); };
  const heading = (text: string) => <Body style={{ fontWeight: '700' }}>{text}</Body>;

  return (
    <Screen title={t.settings} cover={cover} popup={popup} onBack={pop ? close : view === 'list' ? undefined : () => go('list')}>
      {done && <Card tone="soft"><Body style={{ fontWeight: '700', color: color.onFoam }}>{done}</Body></Card>}
      <Group icon="lifebuoy" title={t.supportTitle} sub={t.supportSub} open={open === 'support'} onPress={() => toggle('support')}>
        <Row icon="play-circle-outline" label={t.tourTitle} onPress={() => router.push('/tutorial')} />
        {settings.tutorial_url && <Row icon="youtube" label={t.watchVideo} onPress={() => show('video')} />}
        <Row icon="phone-outline" label={t.contactsTitle} onPress={() => show('contacts')} />
        <Row icon="shield-check-outline" label={t.privacyTitle} onPress={() => show('privacy')} />
      </Group>
      <Group icon="palette-outline" title={t.appearTitle} sub={t.appearSub} open={open === 'look'} onPress={() => toggle('look')}>
        {heading(t.language)}
        <Choices options={LANGUAGES} value={language} onChange={(next) => { setDone(null); setLanguage(next); }} />
        {heading(t.modeTitle)}
        <Choices value={appearance} onChange={setAppearance} options={[['system', t.lookSystem, 'cellphone'], ['light', t.lookLight, 'weather-sunny'], ['dark', t.lookDark, 'weather-night']]} />
        <Row icon="apps" label={t.lookSetting} onPress={() => { setDraft(look); go('look'); }} />
      </Group>
      <Group icon="database-outline" title={t.storageTitle} sub={t.storageSub} open={open === 'storage'} onPress={() => toggle('storage')}>
        <Row icon="chat-remove-outline" label={t.clearChat} onPress={() => show('chat')} />
        <Row icon="folder-remove-outline" label={t.clearCodes} disabled={!cases.length} onPress={() => show('codes')} />
      </Group>
      {canAutoSms && (
        <Group icon="message-alert-outline" title={t.offlineSms} open={open === 'sms'} onPress={() => toggle('sms')}>
          <Button kind="soft" icon={autoSms ? 'message-check-outline' : 'message-off-outline'} label={autoSms ? t.autoSmsOn : t.autoSmsOff} onPress={onAutoSms} />
          {smsBlocked && <SmsBlocked />}
          <Note>{t.autoSmsSeen}</Note>
        </Group>
      )}
      <Group icon="lock-outline" title={t.lockTitle} sub={t.lockSub} open={open === 'lock'} onPress={() => toggle('lock')}>
        <Toggle label={t.lockTitle} on={appLock} onPress={() => (appLock ? show('unlock') : go('lock'))} />
        <Note>{appLock ? t.lockOnNote : t.lockOffNote}</Note>
        <Row icon="lock-reset" label={t.changePin} onPress={() => go('current')} />
      </Group>
    </Screen>
  );
}
