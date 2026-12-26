import { Linking } from 'react-native';
import { CallButtons } from '@/components/help';
import { Body, Button, Note } from '@/components/ui';
import { useApp } from '@/lib/app-state';

/** Every way to reach a person. Shown on the Report page and in Settings. */
export function ContactList() {
  const { t, contacts } = useApp();
  return (
    <>
      <CallButtons contacts={contacts} police />
      {contacts.filter((c) => c.telegram).map((c) => (
        <Button key={c.id} kind="soft" icon="send-circle-outline" label={`${t.telegram}: ${c.label}`}
          onPress={() => void Linking.openURL(`https://t.me/${c.telegram!.replace('@', '')}`)} />
      ))}
      {contacts.length === 0 && <Body>{t.noNumbers}</Body>}
      <Note>{t.callNote}</Note>
    </>
  );
}
