import { Linking } from 'react-native';
import { Body, Button, Card } from '@/components/ui';
import { useApp } from '@/lib/app-state';

/** Android 15 and newer hide the SMS permission from apps that did not come from Google Play. Only she can open it, in the phone's settings. */
export function SmsBlocked() {
  const { t } = useApp();
  return (
    <Card>
      <Body>{t.autoSmsDenied}</Body>
      <Button icon="cog-outline" label={t.openPhoneSettings} onPress={() => void Linking.openSettings().catch(() => undefined)} />
    </Card>
  );
}
