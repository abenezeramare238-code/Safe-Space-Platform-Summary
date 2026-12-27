import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { CallButtons, OfflineCard, useEmergency } from '@/components/help';
import { ReportForm, type ReportStage } from '@/components/report-form';
import { Body, Button, Card, Field, Note, Screen, Title, Working } from '@/components/ui';
import { api, ApiError, type Draft } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { goBack } from '@/lib/go-back';
import { toHistory, type Message } from '@/lib/chat';
import * as store from '@/lib/store';
import { useTheme } from '@/lib/theme';

/** From the chat: explain, ask, summary to approve, who will see it, details, case code. */
export default function GuidedReport() {
  const { t, language, contacts } = useApp();
  const { color } = useTheme();
  const emergency = useEmergency();
  const [step, setStep] = useState<'explain' | 'summary' | 'details'>('explain');
  const [stage, setStage] = useState<ReportStage>('before');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [summary, setSummary] = useState('');
  const [failed, setFailed] = useState<'offline' | 'other' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const leave = useCallback(() => router.dismissTo('/home'), []);

  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const chat = await store.read<Message[]>('chat', []);
        // The summary is in the language she spoke or wrote in.
        const used = chat.findLast((m) => m.role === 'user' && m.modelText)?.language ?? language;
        const result = await api.draft(used, toHistory(chat, 40));
        if (current) { setDraft(result); setSummary(result.summary); }
      } catch (e) {
        if (current) setFailed(e instanceof ApiError && e.status !== 0 ? 'other' : 'offline');
      }
    })();
    return () => { current = false; };
  }, [language, attempt]);

  const retry = () => { setFailed(null); setAttempt((n) => n + 1); };

  return (
    <Screen title={t.reportTitle} cover={emergency.cover} nav={false}
      onBack={step === 'details' ? () => (stage === 'sent' ? leave() : stage === 'form' ? setStage('before') : setStep('summary')) : step === 'summary' ? () => setStep('explain') : undefined}>
      {!draft && !failed && <Working label={t.makingDraft} />}
      {failed === 'offline' && <OfflineCard onSms={emergency.smsOnly} onRetry={retry} />}
      {failed === 'other' && (
        <Card tone="soft">
          <Body style={{ color: color.onFoam }}>{t.aiFailed}</Body>
          <Button icon="refresh" label={t.tryAgain} onPress={retry} />
          <Button kind="soft" label={t.writeReport} onPress={() => router.replace('/contact')} />
          <CallButtons contacts={contacts} />
        </Card>
      )}
      {draft && step === 'explain' && (
        <>
          <Card>
            <Title>{t.understandTitle}</Title>
            <Body>{draft.explanation}</Body>
            <Note>{t.notJudgment}</Note>
          </Card>
          <Body style={{ fontWeight: '700' }}>{t.askReport}</Body>
          <Button label={t.yes} onPress={() => setStep('summary')} />
          <Button kind="soft" label={t.no} onPress={goBack} />
        </>
      )}
      {draft && step === 'summary' && (
        <>
          <Title>{t.summaryTitle}</Title>
          <Body>{t.summaryBody}</Body>
          <Field label={t.whatHappened} multiline maxLength={8000} value={summary} onChangeText={setSummary} style={{ minHeight: 240 }} />
          <Button icon="check" label={t.approve} disabled={!summary.trim()} onPress={() => setStep('details')} />
        </>
      )}
      {draft && step === 'details' && <ReportForm key={summary} stage={stage} onStage={setStage} details={summary} language={draft.reply_language} onDone={leave} onSms={emergency.smsOnly} />}
    </Screen>
  );
}
