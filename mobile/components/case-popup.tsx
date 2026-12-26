import { useState } from 'react';
import { View } from 'react-native';
import { OfflineCard } from '@/components/help';
import { PinPad } from '@/components/pin-pad';
import { Popup } from '@/components/popup';
import { PHONE } from '@/components/report-form';
import { Body, Button, Card, Field, Note, Problem, Working } from '@/components/ui';
import { api, ApiError, type CaseStatus, type OwnReport, type ReportText } from '@/lib/api';
import { useApp, type SavedCase } from '@/lib/app-state';
import * as store from '@/lib/store';
import { useTheme } from '@/lib/theme';

type Action = 'view' | 'edit' | 'delete';
type Step = 'menu' | 'pin' | 'loading' | 'open';
type Found = CaseStatus & Partial<OwnReport>;
const FIELDS = ['details', 'name', 'address', 'phone', 'contact_note'] as const;
type Values = Record<(typeof FIELDS)[number], string>;

/** Three dots on a saved case: view, edit or delete. Each one asks for the app's PIN first. */
export function CasePopup({ item, onClose, onSms }: { item: SavedCase; onClose: () => void; onSms: () => void }) {
  const { t, removeCase } = useApp();
  const { color } = useTheme();
  const [step, setStep] = useState<Step>('menu');
  const [action, setAction] = useState<Action>('view');
  const [problem, setProblem] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [found, setFound] = useState<Found | null>(null);
  const [values, setValues] = useState<Values | null>(null); // set while she edits
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const labels: Values = { details: t.whatHappened, name: t.name, address: t.address, phone: t.phone, contact_note: t.safeContact };

  const choose = (next: Action) => { setAction(next); setProblem(null); setStep('pin'); };
  const startEditing = (report: Found) => {
    setSaved(false); setChecked(false); setProblem(null);
    setValues(Object.fromEntries(FIELDS.map((key) => [key, report[key] ?? ''])) as Values);
  };

  async function onPin(pin: string) {
    if (!(await store.checkPin(pin))) return setProblem(t.pinWrong);
    setProblem(null); setOffline(false); setStep('loading');
    try {
      // Without a key (an alert, or a report from an older version) only the status can be shown.
      const report: Found = item.key ? await api.openMine(item.code, item.key) : await api.lookup(item.code, pin);
      setFound(report);
      if (action === 'edit' && report.can_edit) startEditing(report);
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      setOffline(status === 0);
      if (status !== 0) setProblem(status === 429 ? t.tooMany : t.caseNotOpened);
    }
    setStep('open');
  }

  const missing = (key: keyof Values) => checked && !values![key].trim();
  async function onSave() {
    if (!values || !item.key) return;
    setChecked(true);
    if (!values.details.trim() || !values.address.trim() || !PHONE.test(values.phone.trim())) return;
    setBusy(true); setProblem(null); setOffline(false);
    const text: ReportText = {
      details: values.details.trim(), name: values.name.trim() || null, address: values.address.trim(),
      phone: values.phone.trim(), contact_note: values.contact_note.trim() || null,
    };
    try {
      setFound(await api.editMine(item.code, item.key, text));
      setValues(null); setSaved(true);
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      if (status === 0) setOffline(true);
      else if (status === 409) { setValues(null); setFound((old) => old && { ...old, status: 'Accepted', can_edit: false }); }
      else setProblem(status === 422 ? t.badPhone : status === 429 ? t.tooMany : t.saveFailed);
    }
    setBusy(false);
  }

  const status = found && (
    <Card tone="soft">
      <Body style={{ fontWeight: '700', color: color.onFoam }}>{t.status[found.status][0]}</Body>
      <Body style={{ color: color.onFoam }}>{t.status[found.status][1]}</Body>
      <Note style={{ color: color.onFoam }}>{t.updated}: {new Date(found.updated_at).toLocaleDateString()}</Note>
    </Card>
  );
  const report = found && (found.details
    ? FIELDS.filter((key) => found[key]).map((key) => <View key={key}><Note>{labels[key]}</Note><Body>{found[key]}</Body></View>)
    : <Note>{t.statusOnly}</Note>);

  return (
    <Popup title={item.code} onClose={onClose}>
      {step === 'menu' && (
        <>
          <Note>{new Date(item.at).toLocaleDateString()}</Note>
          <Button kind="soft" icon="eye-outline" label={t.view} onPress={() => choose('view')} />
          <Button kind="soft" icon="pencil-outline" label={t.edit} onPress={() => choose('edit')} />
          <Button kind="soft" icon="delete-outline" label={t.delete} onPress={() => choose('delete')} />
        </>
      )}
      {step === 'pin' && <><Body>{t.typePin}</Body><Problem>{problem}</Problem><PinPad onDone={onPin} /></>}
      {step === 'loading' && <Working label={t.wait} />}
      {step === 'open' && (
        <>
          {saved && <Card tone="soft"><Body style={{ fontWeight: '700', color: color.onFoam }}>{t.changesSaved}</Body></Card>}
          {values ? (
            <>
              <Note>{t.editNote}</Note>
              {FIELDS.map((key) => (
                <Field key={key} label={labels[key]} value={values[key]} onChangeText={(text) => setValues({ ...values, [key]: text })}
                  multiline={key === 'details'} keyboardType={key === 'phone' ? 'phone-pad' : 'default'}
                  maxLength={{ details: 8000, name: 160, address: 400, phone: 30, contact_note: 500 }[key]}
                  error={key === 'phone' ? (checked && !PHONE.test(values.phone.trim()) ? t.badPhone : undefined)
                    : (key === 'details' || key === 'address') && missing(key) ? t.required : undefined} />
              ))}
            </>
          ) : <>{status}{report}</>}
          <Problem>{problem}</Problem>
          {offline && action !== 'delete' && <OfflineCard onSms={onSms} onRetry={values ? onSave : () => setStep('pin')} />}
          {action === 'delete' ? (
            <>
              <Body style={{ fontWeight: '700' }}>{t.removeAsk}</Body>
              <Note>{t.removeNote}</Note>
              <Button icon="delete-outline" label={t.removeHere} onPress={() => { removeCase(item.code); onClose(); }} />
              <Button kind="soft" label={t.cancel} onPress={onClose} />
            </>
          ) : values ? (
            <>
              <Button icon="check" label={t.saveChanges} busy={busy} onPress={onSave} />
              <Button kind="soft" label={t.cancel} disabled={busy} onPress={() => { setValues(null); setProblem(null); setOffline(false); }} />
            </>
          ) : found?.details ? (found.can_edit
            ? <Button icon="pencil-outline" label={t.edit} onPress={() => startEditing(found)} />
            : <Note>{t.editClosed}</Note>) : null}
        </>
      )}
    </Popup>
  );
}
