import * as Crypto from 'expo-crypto';
import { useRef, useState } from 'react';
import { Text } from 'react-native';
import { OfflineCard } from '@/components/help';
import { Body, Bullets, Button, Card, Field, Problem, Title, useTop } from '@/components/ui';
import { api, ApiError, type Language } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { detectText } from '@/lib/language';
import { useTheme } from '@/lib/theme';

export const PHONE = /^\+?[0-9][0-9 ()-]{5,28}$/;

/** Who will see it, then the details, then the case code. Used by the manual and the guided report. */
export function ReportForm({ details, onCancel, onSms, language: written }: {
  /** Already approved text from the advisor. Without it she writes what happened here. */
  details?: string; onCancel: () => void; onSms: () => void;
  /** The language of `details` */
  language?: Language;
}) {
  const { t, pin, language, addCase } = useApp();
  const { color } = useTheme();
  const [agreed, setAgreed] = useState(false);
  const [values, setValues] = useState({ details: details ?? '', name: '', address: '', phone: '', contact_note: '' });
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<'offline' | 'limit' | 'other' | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const reference = useRef(Crypto.randomUUID());
  /** Lets this phone, and nobody else, open the report again. */
  const [ownerKey] = useState(() => Array.from(Crypto.getRandomBytes(32), (b) => b.toString(16).padStart(2, '0')).join(''));
  const set = (key: keyof typeof values) => (text: string) => setValues((old) => ({ ...old, [key]: text }));
  const missing = (key: keyof typeof values) => (checked && !values[key].trim() ? t.required : undefined);
  useTop(`${agreed}${code}`);
  const phoneOk = PHONE.test(values.phone.trim());

  async function send() {
    setChecked(true);
    const { contact_note, name, ...needed } = values;
    if (Object.values(needed).some((v) => !v.trim()) || !phoneOk || !pin) return;
    setBusy(true);
    setFailure(null);
    try {
      const result = await api.report({
        details: values.details.trim(), name: name.trim() || null, address: values.address.trim(), phone: values.phone.trim(),
        contact_note: contact_note.trim() || null, pin, language: written ?? detectText(values.details, language), client_ref: reference.current, owner_key: ownerKey,
      });
      addCase(result.case_code, ownerKey);
      setCode(result.case_code);
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      setFailure(status === 0 ? 'offline' : status === 429 ? 'limit' : 'other');
    }
    setBusy(false);
  }

  if (code) {
    return (
      <Card>
        <Title>{t.receivedTitle}</Title>
        <Body>{t.receivedBody}</Body>
        <Body style={{ fontWeight: '700' }}>{t.yourCode}</Body>
        <Text selectable style={{ fontSize: 40, fontWeight: '800', letterSpacing: 3, color: color.text }} numberOfLines={1} adjustsFontSizeToFit>{code}</Text>
        <Body>{t.codeNote}</Body>
        <Button label={t.done} onPress={onCancel} />
      </Card>
    );
  }
  if (!agreed) {
    return (
      <Card>
        <Title>{t.beforeTitle}</Title>
        <Bullets items={t.before} icon="shield-account" />
        <Button label={t.next} onPress={() => setAgreed(true)} />
        <Button kind="soft" label={t.cancel} onPress={onCancel} />
      </Card>
    );
  }
  return (
    <Card>
      {details === undefined && <Field label={t.whatHappened} multiline maxLength={8000} value={values.details} onChangeText={set('details')} error={missing('details')} />}
      <Field label={t.name} maxLength={160} value={values.name} onChangeText={set('name')} />
      <Field label={t.address} maxLength={400} value={values.address} onChangeText={set('address')} error={missing('address')} />
      <Field label={t.phone} keyboardType="phone-pad" maxLength={30} value={values.phone} onChangeText={set('phone')}
        error={missing('phone') ?? (checked && !phoneOk ? t.badPhone : undefined)} />
      <Field label={t.safeContact} maxLength={500} value={values.contact_note} onChangeText={set('contact_note')} />
      {failure === 'offline' && <OfflineCard onSms={onSms} />}
      <Problem>{failure ? (failure === 'limit' ? t.tooMany : t.sendFailed) : null}</Problem>
      <Button icon="send" label={t.sendReport} busy={busy} onPress={send} />
      <Button kind="soft" label={t.cancel} disabled={busy} onPress={onCancel} />
    </Card>
  );
}
