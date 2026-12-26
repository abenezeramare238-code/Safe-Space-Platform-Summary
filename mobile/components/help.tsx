import { useCallback, useState, type ReactNode } from 'react';
import { Linking, View } from 'react-native';
import { Body, Button, Card, Note, Title, Working } from '@/components/ui';
import type { Contact } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { findPlace, openSms, sendEmergency, sendSms, type Outcome } from '@/lib/emergency';

export const callNumber = (phone: string) => void Linking.openURL(`tel:${phone.replace(/[^+\d]/g, '')}`);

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

type Stage = null | 'confirm' | 'confirmSms' | 'sending' | Outcome['kind'];

/** The emergency steps, shown as a page cover so that Exit stays visible. */
export function useEmergency(): { cover: ReactNode; ask: () => void; smsOnly: () => void } {
  const { t, contacts, pin, addCase, autoSms } = useApp();
  const [stage, setStage] = useState<Stage>(null);

  const send = useCallback(async () => {
    setStage('sending');
    const result = await sendEmergency(contacts, pin, autoSms);
    if (result.kind === 'sent') addCase(result.caseCode);
    setStage(result.kind);
  }, [contacts, pin, addCase, autoSms]);

  const sms = useCallback(async (automatic: boolean) => {
    setStage('sending');
    const place = await findPlace();
    setStage((await (automatic ? sendSms(contacts, place, true) : openSms(contacts, place))).kind);
  }, [contacts]);
  // The messages app is itself a last check. Without it, she confirms here.
  const smsOnly = useCallback(() => (autoSms ? setStage('confirmSms') : void sms(false)), [autoSms, sms]);

  let cover: ReactNode = null;
  if (stage === 'confirm' || stage === 'confirmSms') {
    const alert = stage === 'confirm';
    cover = (
      <>
        <Title style={{ textAlign: 'center' }}>{alert ? t.confirmEmergency : t.confirmSms}</Title>
        <Button kind="sos" icon="alert" label={t.yes} onPress={() => (alert ? send() : sms(true))} />
        <Button kind="soft" label={t.no} onPress={() => setStage(null)} />
      </>
    );
  } else if (stage === 'sending') {
    cover = <><Title style={{ textAlign: 'center' }}>{t.sending}</Title><Working label={t.sendingSub} /></>;
  } else if (stage) {
    const [title, body] = {
      sent: [t.sentTitle, t.sentBody], smsSent: [t.smsSentTitle, t.smsSentBody], sms: [t.smsTitle, t.smsBody], call: [t.callTitle, t.callBody],
    }[stage];
    cover = (
      <>
        <Title>{title}</Title>
        <Body>{body}</Body>
        {stage === 'sms' && <Button icon="message-text" label={t.smsAgain} onPress={() => sms(false)} />}
        {stage === 'call' && !contacts.length && <Note>{t.noNumbers}</Note>}
        <CallButtons contacts={contacts} police />
        <Button kind="soft" label={t.close} onPress={() => setStage(null)} />
      </>
    );
  }
  return { cover, ask: () => setStage('confirm'), smsOnly };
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
