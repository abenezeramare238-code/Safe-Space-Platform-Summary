import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { ContactList } from '@/components/contact-list';
import { Popup } from '@/components/popup';
import { Body, Button, Card, Icon, Note, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { ease, lift, radius, themed, useTheme, type Touch } from '@/lib/theme';

/** Questions and answers written by the admin. Saved on the phone, so they open without internet. */
export default function Help() {
  const { t, faqs, sync } = useApp();
  const styles = useStyles();
  const { color } = useTheme();
  const [open, setOpen] = useState<string | null>(null);
  const [calling, setCalling] = useState(false);
  useEffect(() => { void sync(); }, [sync]);
  return (
    <Screen title={t.help} onBack={calling ? () => setCalling(false) : undefined}
      popup={calling && <Popup title={t.contactsTitle} onClose={() => setCalling(false)}><ContactList /></Popup>}>
      <Body>{t.helpBody}</Body>
      {faqs.length === 0 && <Card tone="soft"><Body>{t.helpEmpty}</Body></Card>}
      {faqs.map((faq) => {
        const shown = open === faq.id;
        return (
          <View key={faq.id} style={styles.item}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: shown }} accessibilityLabel={faq.question}
              onPress={() => setOpen(shown ? null : faq.id)}
              style={(touch: Touch) => [styles.question, ease, { borderColor: touch.focused ? color.brand : 'transparent' }, lift(color, touch)]}>
              <Body style={{ flex: 1, fontWeight: '700' }}>{faq.question}</Body>
              <Icon name={shown ? 'chevron-up' : 'chevron-down'} size={28} color={color.brand} />
            </Pressable>
            {shown && <Body style={styles.answer}>{faq.answer}</Body>}
          </View>
        );
      })}
      <Note>{t.helpMore}</Note>
      <Button kind="soft" icon="phone-outline" label={t.contactsTitle} onPress={() => setCalling(true)} />
    </Screen>
  );
}

const useStyles = themed((color) => ({
  item: { borderRadius: radius, borderWidth: 1, borderColor: color.line, backgroundColor: color.card },
  question: { minHeight: 64, borderRadius: radius, borderWidth: 2, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  answer: { paddingHorizontal: 16, paddingBottom: 18 },
}));
