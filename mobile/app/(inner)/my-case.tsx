import { useState } from 'react';
import { OfflineCard, useEmergency } from '@/components/help';
import { Body, Button, Card, Field, Note, Problem, Screen, Title } from '@/components/ui';
import { api, ApiError, type CaseStatus } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { statusText } from '@/lib/strings';

export default function MyCase() {
  const { t, language, cases } = useApp();
  const emergency = useEmergency();
  const [code, setCode] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<CaseStatus | null>(null);
  const [failure, setFailure] = useState<number | null>(null);

  async function check() {
    setBusy(true); setFailure(null); setFound(null);
    try {
      setFound(await api.lookup(code.trim(), pin));
      setPin('');
    } catch (e) { setFailure(e instanceof ApiError ? e.status : 0); }
    setBusy(false);
  }

  return (
    <Screen title={t.myCase} cover={emergency.cover}>
      {found && (
        <Card tone="soft">
          <Note>{found.case_code}</Note>
          <Title>{statusText(found.status, language)[0]}</Title>
          <Body>{statusText(found.status, language)[1]}</Body>
          <Note>{t.updated}: {new Date(found.updated_at).toLocaleDateString()}</Note>
        </Card>
      )}
      <Body>{t.caseBody}</Body>
      {cases.length > 0 && (
        <Card>
          <Body style={{ fontWeight: '700' }}>{t.savedCodes}</Body>
          {cases.map((c) => (
            <Button key={c.code} kind={c.code === code ? 'main' : 'soft'} label={`${c.code}  (${new Date(c.at).toLocaleDateString()})`} onPress={() => setCode(c.code)} />
          ))}
        </Card>
      )}
      <Field label={t.caseCode} value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={12} placeholder="HW-XXXX" />
      <Field label={t.casePin} value={pin} onChangeText={(v) => setPin(v.replace(/\D/g, ''))} keyboardType="number-pad" secureTextEntry maxLength={6} />
      {failure === 0 && <OfflineCard onSms={emergency.smsOnly} />}
      <Problem>{failure === 404 || failure === 422 ? t.caseNotFound : failure === 429 ? t.tooMany : failure ? t.tryAgain : null}</Problem>
      <Button icon="magnify" label={t.check} busy={busy} disabled={code.trim().length < 4 || pin.length !== 6} onPress={check} />
    </Screen>
  );
}
