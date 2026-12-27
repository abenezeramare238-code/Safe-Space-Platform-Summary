import * as Crypto from 'expo-crypto';
import { useCallback, useState, type ReactNode } from 'react';
import { Linking, View } from 'react-native';
import { Body, Button, Card, Note, Title, Working } from '@/components/ui';
import type { Contact } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { findPlace, openSms, sendEmergency, smsByItself, tellMistake, type Alert } from '@/lib/emergency';
import { emergencySms, MISTAKE_SMS } from '@/lib/sms';

export const callNumber = (phone: string) => void Linking.openURL(`tel:${phone.replace(/[^+\d]/g, '')}`);

/** The police in Hawassa, given by the team. The admin's own police number is a separate button. */
export const HAWASSA_POLICE = '7614';

export function CallButtons({ contacts, police = false }: { contacts: Contact[]; police?: boolean }) {
  const { t, settings } = useApp();
  const number = settings.police_phone;
  return (
    <>
      {contacts.filter((c) => c.phone).map((c) => (
        <Button key={c.id} kind="soft" icon="phone" label={`${t.call}: ${c.label}`} onPress={() => callNumber(c.phone!)} />
      ))}
      {police && number && <Button kind="soft" icon="phone" label={`${t.police} ${number}`} onPress={() => callNumber(number)} />}
    </>
  );
}

type Stage = null | 'confirm' | 'confirmSms' | 'sending' | 'result' | 'askMistake' | 'stopping' | 'stopped' | 'notStopped';

/** The emergency steps, shown as a page cover so that Exit stays visible. */
export function useEmergency(): { cover: ReactNode; ask: () => void; smsOnly: () => void; mistake: () => void } {
  const { t, contacts, pin, addCase, autoSms, lastAlert, setLastAlert } = useApp();
  const [stage, setStage] = useState<Stage>(null);
  const [text, setText] = useState('');
  /** The alert that was just taken back, for the last page */
  const [stopped, setStopped] = useState<Alert | null>(null);

  // Everything is saved before the messages app opens, because leaving this app locks it.
  const compose = useCallback(async (alert: Alert, words: string) => {
    setText(words);
    setLastAlert(alert);
    setStage('result');
    if (alert.sms === 'none' && contacts.some((c) => c.is_emergency_sms && c.phone)) {
      setLastAlert({ ...alert, sms: 'opened' });
      if (!(await openSms(contacts, words))) setLastAlert(alert);
    }
  }, [contacts, setLastAlert]);

  const send = useCallback(async () => {
    setStage('sending');
    const { alert, caseCode, text: words } = await sendEmergency(contacts, pin, autoSms);
    if (caseCode) addCase(caseCode);
    await compose(alert, words);
  }, [contacts, pin, addCase, autoSms, compose]);

  const sms = useCallback(async (automatic: boolean) => {
    setStage('sending');
    const words = emergencySms(await findPlace());
    const sent = automatic && (await smsByItself(contacts, words));
    await compose({ ref: Crypto.randomUUID(), at: new Date().toISOString(), online: false, sms: sent ? 'sent' : 'none' }, words);
  }, [contacts, compose]);
  // The messages app is itself a last check. Without it, she confirms here.
  const smsOnly = useCallback(() => (autoSms ? setStage('confirmSms') : void sms(false)), [autoSms, sms]);

  const stop = useCallback(async () => {
    if (!lastAlert) return setStage(null);
    setStage('stopping');
    const done = await tellMistake(lastAlert, contacts);
    if (done) { setStopped(lastAlert); setLastAlert(null); }
    setStage(done ? 'stopped' : 'notStopped');
  }, [lastAlert, contacts, setLastAlert]);

  const centered = { textAlign: 'center' } as const;
  let cover: ReactNode = null;
  if (stage === 'confirm' || stage === 'confirmSms') {
    const alert = stage === 'confirm';
    cover = (
      <>
        <Title style={centered}>{alert ? t.confirmEmergency : t.confirmSms}</Title>
        <Button kind="sos" icon="alert" label={t.yes} onPress={() => (alert ? send() : sms(true))} />
        <Button kind="soft" label={t.no} onPress={() => setStage(null)} />
      </>
    );
  } else if (stage === 'sending') {
    cover = <><Title style={centered}>{t.sending}</Title><Working label={t.sendingSub} /></>;
  } else if (stage === 'askMistake') {
    cover = (
      <>
        <Title style={centered}>{t.mistakeAsk}</Title>
        <Body style={centered}>{t.mistakeAskBody}</Body>
        <Button icon="bell-off-outline" label={t.mistakeYes} onPress={stop} />
        <Button kind="soft" label={t.mistakeNo} onPress={() => setStage(lastAlert ? 'result' : null)} />
      </>
    );
  } else if (stage === 'stopping') {
    cover = <Working label={t.mistakeStopping} />;
  } else if (stage === 'stopped') {
    cover = (
      <>
        <Title>{t.mistakeDone}</Title>
        <Body>{t.mistakeDoneBody}</Body>
        {/* Only she knows whether she pressed Send in her messages. */}
        {stopped?.sms === 'opened' && <><Note>{t.mistakeSmsNote}</Note><Button kind="soft" icon="message-text" label={t.mistakeSms} onPress={() => void openSms(contacts, MISTAKE_SMS)} /></>}
        <Button label={t.close} onPress={() => setStage(null)} />
      </>
    );
  } else if (stage === 'notStopped') {
    cover = (
      <>
        <Title>{t.mistakeFailed}</Title>
        <Body>{t.mistakeFailedBody}</Body>
        <Button icon="refresh" label={t.tryAgain} onPress={stop} />
        <CallButtons contacts={contacts} />
        <Button kind="soft" label={t.close} onPress={() => setStage(null)} />
      </>
    );
  } else if (stage === 'result' && lastAlert) {
    const { online, sms: how } = lastAlert;
    const [title, body] = online ? [t.sentTitle, t.sentBody]
      : { sent: [t.smsSentTitle, t.smsSentBody], opened: [t.smsTitle, t.smsBody], none: [t.callTitle, t.callBody] }[how];
    cover = (
      <>
        <Title>{title}</Title>
        <Body>{body}</Body>
        {online && how !== 'none' && <Body>{how === 'sent' ? t.smsAlso : t.smsAlsoOpen}</Body>}
        {how === 'opened' && <Button icon="message-text" label={t.smsAgain} onPress={() => void openSms(contacts, text)} />}
        {how === 'none' && !online && !contacts.length && <Note>{t.noNumbers}</Note>}
        {(online || how !== 'none') && <Button kind="soft" icon="bell-off-outline" label={t.mistake} onPress={() => setStage('askMistake')} />}
        <CallButtons contacts={contacts} police />
        <Button kind="soft" label={t.close} onPress={() => setStage(null)} />
      </>
    );
  }
  return { cover, ask: () => setStage('confirm'), smsOnly, mistake: () => setStage('askMistake') };
}

const STILL_SHOWN = 60 * 60 * 1000;

/** On the home page after an alert, because opening the messages app or pressing Exit closes the page that offered this. */
export function AlertCard({ onMistake }: { onMistake: () => void }) {
  const { t, lastAlert, setLastAlert } = useApp();
  if (!lastAlert || (!lastAlert.online && lastAlert.sms === 'none') || Date.now() - Date.parse(lastAlert.at) > STILL_SHOWN) return null;
  const at = new Date(lastAlert.at);
  return (
    <Card>
      <Body style={{ fontWeight: '700' }}>{t.alertSentAt} {String(at.getHours()).padStart(2, '0')}:{String(at.getMinutes()).padStart(2, '0')}</Body>
      <Button small kind="soft" icon="bell-off-outline" label={t.mistake} onPress={onMistake} />
      <Button small kind="soft" label={t.alertRight} onPress={() => setLastAlert(null)} />
    </Card>
  );
}

/** Shown wherever something needs the internet and there is none. */
export function OfflineCard({ onSms, onRetry }: { onSms: () => void; onRetry?: () => void }) {
  const { t, contacts } = useApp();
  return (
    <Card>
      <Body style={{ fontWeight: '700' }}>{t.offlineTitle}</Body>
      <Body>{t.offlineBody}</Body>
      <Button kind="sos" icon="message-alert" label={t.offlineSms} onPress={onSms} />
      <View style={{ gap: 10 }}><CallButtons contacts={contacts} police={!contacts.some((c) => c.phone)} /></View>
      {onRetry && <Button kind="soft" icon="refresh" label={t.tryAgain} onPress={onRetry} />}
    </Card>
  );
}
