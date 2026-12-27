import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CasePopup } from '@/components/case-popup';
import { OfflineCard, useEmergency } from '@/components/help';
import { Body, Button, Card, Field, Icon, Note, Problem, Screen, Title, useTop } from '@/components/ui';
import { api, ApiError, type CaseStatus } from '@/lib/api';
import { useApp, type SavedCase } from '@/lib/app-state';
import { ease, lift, themed, useTheme, type Touch } from '@/lib/theme';

const PAGE = 5;

/** The answer is shown above the form, so bring it into view. */
function ShowTop({ when }: { when: unknown }) { useTop(when); return null; }

function SavedCases({ onOpen }: { onOpen: (item: SavedCase) => void }) {
  const { t, cases } = useApp();
  const styles = useStyles();
  const { color } = useTheme();
  const [wanted, setPage] = useState(0);
  const pages = Math.ceil(cases.length / PAGE);
  const page = Math.min(wanted, pages - 1); // deleting the last one on a page moves her to the page before
  const arrow = (label: string, icon: 'chevron-left' | 'chevron-right', to: number) => {
    const off = to < 0 || to >= pages;
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} disabled={off} onPress={() => setPage(to)}
        style={(touch: Touch) => [styles.arrow, ease, { opacity: off ? 0.35 : 1 }, touch.focused && { borderColor: color.brand }, lift(color, touch)]}>
        <Icon name={icon} size={30} color={color.text} />
      </Pressable>
    );
  };
  return (
    <Card>
      <Body style={{ fontWeight: '700' }}>{t.savedCodes}</Body>
      {cases.slice(page * PAGE, (page + 1) * PAGE).map((item) => (
        <View key={item.code} style={styles.row}>
          <Icon name="folder-heart-outline" size={26} color={color.brand} />
          <View style={{ flex: 1 }}><Text style={styles.code}>{item.code}</Text><Note>{new Date(item.at).toLocaleDateString()}</Note></View>
          <Pressable accessibilityRole="button" accessibilityLabel={`${t.options}: ${item.code}`} onPress={() => onOpen(item)}
            style={(touch: Touch) => [styles.dots, ease, touch.focused && { borderColor: color.brand }, touch.hovered && { backgroundColor: color.foam }, lift(color, touch)]}>
            <Icon name="dots-vertical" size={28} color={color.text} />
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
  const { color } = useTheme();
  const emergency = useEmergency();
  const [open, setOpen] = useState<SavedCase | null>(null);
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
      popup={open && <CasePopup item={open} onClose={() => setOpen(null)} onSms={() => { setOpen(null); emergency.smsOnly(); }} />}>
      <ShowTop when={found} />
      {found && (
        <Card tone="soft">
          <Note style={{ color: color.onFoam }}>{found.case_code}</Note>
          <Title style={{ color: color.onFoam }}>{t.status[found.status][0]}</Title>
          <Body style={{ color: color.onFoam }}>{t.status[found.status][1]}</Body>
          <Note style={{ color: color.onFoam }}>{t.updated}: {new Date(found.updated_at).toLocaleDateString()}</Note>
        </Card>
      )}
      {cases.length > 0 && <SavedCases onOpen={setOpen} />}
      <Card>
        <Body style={{ fontWeight: '700' }}>{t.otherCode}</Body>
        <Note>{t.caseBody}</Note>
        <Field label={t.caseCode} value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={12} placeholder="HW-XXXX" />
        <Field label={t.casePin} value={pin} onChangeText={(v) => setPin(v.replace(/\D/g, ''))} keyboardType="number-pad" secureTextEntry maxLength={6} />
        {failure === 0 && <OfflineCard onSms={emergency.smsOnly} />}
        <Problem>{failure === 404 || failure === 422 ? t.caseNotFound : failure === 429 ? t.tooMany : failure ? t.tryAgain : null}</Problem>
        <Button icon="magnify" label={t.check} busy={busy} disabled={code.trim().length < 4 || pin.length !== 6} onPress={check} />
      </Card>
    </Screen>
  );
}

const useStyles = themed((color) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, borderRadius: 16, borderWidth: 1, borderColor: color.line, backgroundColor: color.raised, paddingLeft: 14, paddingRight: 6, paddingVertical: 6 },
  code: { fontSize: 19, lineHeight: 26, fontWeight: '700', letterSpacing: 1, color: color.text },
  dots: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18 },
  arrow: { width: 56, height: 52, borderRadius: 16, borderWidth: 2, borderColor: color.control, alignItems: 'center', justifyContent: 'center' },
}));
