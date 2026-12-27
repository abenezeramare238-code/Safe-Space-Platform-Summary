import { View } from 'react-native';
import { CenterList } from '@/components/center-list';
import { CallButtons } from '@/components/help';
import { Body, Card, Icon, Note, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { useTheme } from '@/lib/theme';

export default function Nearest() {
  const { t, centers, contacts } = useApp();
  const { color } = useTheme();
  return (
    <Screen title={t.nearest}>
      <Note>{t.nearestBody}</Note>
      {centers.length ? <CenterList /> : <Card><Body>{t.nearestEmpty}</Body><CallButtons contacts={contacts} /></Card>}
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <Icon name="shield-alert-outline" size={24} color={color.brand} />
        <Note style={{ flex: 1 }}>{t.nearestTraces}</Note>
      </View>
    </Screen>
  );
}
