import { router } from 'expo-router';
import { useState } from 'react';
import { useEmergency } from '@/components/help';
import { ReportForm, type ReportStage } from '@/components/report-form';
import { Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';

const home = () => router.dismissTo('/home');

export default function ReportScreen() {
  const { t } = useApp();
  const emergency = useEmergency();
  const [stage, setStage] = useState<ReportStage>('before');
  return (
    <Screen title={t.reportTitle} cover={emergency.cover} nav={stage !== 'form'}
      onBack={stage === 'form' ? () => setStage('before') : stage === 'sent' ? home : undefined}>
      <ReportForm stage={stage} onStage={setStage} onDone={home} onSms={emergency.smsOnly} />
    </Screen>
  );
}
