import { useState } from 'react';
import { ContactList } from '@/components/contact-list';
import { useEmergency } from '@/components/help';
import { ReportForm } from '@/components/report-form';
import { Button, Card, Screen, Title } from '@/components/ui';
import { useApp } from '@/lib/app-state';

export default function ContactScreen() {
  const { t } = useApp();
  const emergency = useEmergency();
  const [writing, setWriting] = useState(false);
  return (
    <Screen title={t.contact} cover={emergency.cover} nav={!writing} onBack={writing ? () => setWriting(false) : undefined}>
      {!writing && (
        <Card>
          <Title>{t.callTitle2}</Title>
          <ContactList />
        </Card>
      )}
      {writing
        ? <ReportForm onCancel={() => setWriting(false)} onSms={emergency.smsOnly} />
        : <Button icon="file-document-edit-outline" label={t.writeReport} onPress={() => setWriting(true)} />}
    </Screen>
  );
}
