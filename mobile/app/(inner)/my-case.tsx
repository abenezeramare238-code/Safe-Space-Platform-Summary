import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CasePopup } from '@/components/case-popup';
import { OfflineCard, useEmergency } from '@/components/help';
import { Body, Button, Card, Field, Icon, Note, Problem, Screen, Title, useTop } from '@/components/ui';
import { api, ApiError, type CaseStatus } from '@/lib/api';
import { useApp, type SavedCase } from '@/lib/app-state';
import { ease, lift, themed, useTheme, type Touch } from '@/lib/theme';

const PAGE = 6;

/** The answer is shown above the form, so bring it into view. */
function ShowTop({ when }: { when: unknown }) { useTop(when); return null; }

function SavedCases({ onOpen }: { onOpen: (item: SavedCase, menu: boolean) => void }) {
  const { t, cases } = useApp();
  const styles = useStyles();
  const { color } = useTheme();
  const [wanted, setPage] = useState(0);
  const pages = Math.ceil(cases.length / PAGE);
  const page = Math.min(wanted, pages - 1); // deleting the last one on a page moves her to the page before
  const arrow = (label: string, icon: 'chevron-left' | 'chevron-right', to: number) => {
    const off = to < 0 || to >= pages;
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} disabled={off} hitSlop={6} onPress={() => setPage(to)}
        style={(touch: Touch) => [styles.arrow, ease, { opacity: off ? 0.35 : 1 }, touch.focused && { borderColor: color.brand }, lift(color, touch)]}>
        <Icon name={icon} size={20} color={color.text} />
      </Pressable>
    );
  };
  return (
    <Card style={styles.card}>
      <Body style={styles.heading}>{t.savedCodes}</Body>
      {cases.slice(page * PAGE, (page + 1) * PAGE).map((item) => (
        <View key={item.code} style={styles.row}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${t.view}: ${item.code}`} onPress={() => onOpen(item, false)}
            style={(touch: Touch) => [styles.open, ease, touch.focused && { borderColor: color.brand }, touch.hovered && { backgroundColor: color.foam }]}>
            <Icon name="folder-heart-outline" size={22} color={color.brand} />
            <Text style={styles.code}>{item.code}</Text>
            <Note style={styles.date}>{new Date(item.at).toLocaleDateString()}</Note>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`${t.options}: ${item.code}`} onPress={() => onOpen(item, true)}
            style={(touch: Touch) => [styles.dots, ease, touch.focused && { borderColor: color.brand }, touch.hovered && { backgroundColor: color.foam }, lift(color, touch)]}>
            <Icon name="dots-vertical" size={22} color={color.text} />
          </Pressable>
        </View>
      ))}
      {pages > 1 && (
        <View style={styles.pager}>
          {arrow(t.previousPage, 'chevron-left', page - 1)}
          <Body accessibilityLiveRegion="polite">{page + 1} / {pages}</Body>
          {arrow(t.nextPage, 'chevron-right', page + 1)}
        </View>
      )}
    </Card>
  );
}

export default function MyCase() {
  const { t, cases } = useApp();
  const styles = useStyles();
  const { color } = useTheme();
  const emergency = useEmergency();
  const [open, setOpen] = useState<{ item: SavedCase; menu: boolean } | null>(null);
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
    <Screen title={t.myCase} cover={emergency.cover} onBack={open ? () => setOpen(null) : undefined}
      popup={open && <CasePopup item={open.item} menu={open.menu} onClose={() => setOpen(null)} onSms={() => { setOpen(null); emergency.smsOnly(); }} />}>
      <ShowTop when={found} />
      {found && (
        <Card tone="soft">
          <Note style={{ color: color.onFoam }}>{found.case_code}</Note>
          <Title style={{ color: color.onFoam }}>{t.status[found.status][0]}</Title>
          <Body style={{ color: color.onFoam }}>{t.status[found.status][1]}</Body>
          <Note style={{ color: color.onFoam }}>{t.updated}: {new Date(found.updated_at).toLocaleDateString()}</Note>
        </Card>
      )}
      {cases.length > 0 && <SavedCases onOpen={(item, menu) => setOpen({ item, menu })} />}
      <Card style={styles.card}>
        <Body style={styles.heading}>{t.otherCode}</Body>
        <Note style={styles.date}>{t.caseBody}</Note>
        <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Field small label={t.caseCode} value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={12} placeholder="HW-XXXX" /></View>
        <View style={{ flex: 1 }}><Field small label={t.casePin} value={pin} onChangeText={(v) => setPin(v.replace(/\D/g, ''))} keyboardType="number-pad" secureTextEntry maxLength={6} /></View>
        </View>
        {failure === 0 && <OfflineCard onSms={emergency.smsOnly} />}
        <Problem>{failure === 404 || failure === 422 ? t.caseNotFound : failure === 429 ? t.tooMany : failure ? t.tryAgain : null}</Problem>
        <Button small icon="magnify" label={t.check} busy={busy} disabled={code.trim().length < 4 || pin.length !== 6} onPress={check} />
      </Card>
    </Screen>
  );
}

const useStyles = themed((color) => ({
  card: { padding: 12, gap: 8 },
  heading: { fontSize: 16, lineHeight: 24, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: color.line, backgroundColor: color.raised, overflow: 'hidden' },
  open: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 9, paddingLeft: 11, borderRadius: 11, borderWidth: 1, borderColor: 'transparent' },
  code: { fontSize: 16, lineHeight: 23, fontWeight: '700', letterSpacing: 0.6, color: color.text },
  date: { fontSize: 14, lineHeight: 20 },
  dots: { width: 46, height: 48, borderRadius: 11, borderWidth: 1, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 },
  arrow: { width: 40, height: 36, borderRadius: 10, borderWidth: 1.5, borderColor: color.control, alignItems: 'center', justifyContent: 'center' },
}));
