import { useState } from 'react';
import { Linking } from 'react-native';
import { CallButtons, useEmergency } from '@/components/help';
import { ReportForm } from '@/components/report-form';
import { Body, Button, Card, Note, Screen, Title } from '@/components/ui';
import { useApp } from '@/lib/app-state';

export default function ContactScreen() {
  const { t, contacts } = useApp();
  const emergency = useEmergency();
  const [writing, setWriting] = useState(false);
  return (
    <Screen title={t.contact} cover={emergency.cover} nav={!writing}>
      {!writing && (
        <Card>
          <Title>{t.callTitle2}</Title>
          <CallButtons contacts={contacts} police />
          {contacts.filter((c) => c.telegram).map((c) => (
            <Button key={c.id} kind="soft" icon="send-circle-outline" label={`${t.telegram}: ${c.label}`}
              onPress={() => void Linking.openURL(`https://t.me/${c.telegram!.replace('@', '')}`)} />
          ))}
          {contacts.length === 0 && <Body>{t.noNumbers}</Body>}
          <Note>{t.callNote}</Note>
        </Card>
      )}
      {writing
        ? <ReportForm onCancel={() => setWriting(false)} onSms={emergency.smsOnly} />
        : <Button icon="file-document-edit-outline" label={t.writeReport} onPress={() => setWriting(true)} />}
    </Screen>
  );
}
