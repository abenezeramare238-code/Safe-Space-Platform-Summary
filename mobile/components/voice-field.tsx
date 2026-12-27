import { useEffect, useState, type ComponentProps } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Recorder } from '@/components/recorder';
import { Choices, Field, Icon, Note } from '@/components/ui';
import type { Heard, Language } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { LANGUAGES } from '@/lib/strings';
import { ease, lift, themed, useTheme, type Touch } from '@/lib/theme';
import { useVoice } from '@/lib/use-voice';

/** A box to write in, with a small microphone. What she says is added to what is already there. */
export function VoiceField({ value, onChangeText, onLanguage, onBusy, ...field }: Omit<ComponentProps<typeof Field>, 'value' | 'onChangeText'> & {
  value: string; onChangeText: (text: string) => void;
  /** The language she spoke */
  onLanguage: (language: Language | null) => void;
  /** True while her words are not in the box yet */
  onBusy: (busy: boolean) => void;
}) {
  const { t, settings } = useApp();
  const styles = useStyles();
  const { color } = useTheme();
  /** The last thing she said, in each language it might be, and the text before it. */
  const [heard, setHeard] = useState<{ before: string; as: Language; texts: Partial<Record<Language, string>> } | null>(null);
  const limit = field.maxLength ?? 8000;
  const join = (before: string, words: string) => (before.trim() ? `${before.trimEnd()}\n${words}` : words).slice(0, limit);

  const { voice, seconds, note, setNote, start, pause, finish } = useVoice((result: Heard) => {
    const texts = { ...result.others, [result.language]: result.text };
    setHeard({ before: value, as: result.language, texts });
    onChangeText(join(value, result.text));
    onLanguage(result.language);
  });
  const busy = voice !== 'idle';
  useEffect(() => { onBusy(busy); return () => onBusy(false); }, [busy, onBusy]);
  const listening = voice === 'recording' || voice === 'paused';

  return (
    <View style={{ gap: 8 }}>
      <View>
        <Field {...field} multiline value={value} editable={voice === 'idle'} style={settings.voice_enabled && { paddingRight: 60 }}
          onChangeText={(text) => { setHeard(null); setNote(null); onChangeText(text); if (!text.trim()) onLanguage(null); }} />
        {settings.voice_enabled && voice === 'idle' && (
          <Pressable accessibilityRole="button" accessibilityLabel={t.record} hitSlop={6} onPress={() => { setHeard(null); void start(); }}
            style={(touch: Touch) => [styles.mic, ease, touch.focused && { borderColor: color.brand }, lift(color, touch)]}>
            <Icon name="microphone" size={22} color={color.onFoam} />
          </Pressable>
        )}
      </View>
      {listening && <View style={styles.bar}><Recorder paused={voice === 'paused'} seconds={seconds} onPause={pause} onSend={finish} /></View>}
      {voice === 'transcribing' && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><ActivityIndicator color={color.brand} /><Note>{t.transcribing}</Note></View>}
      {note && voice === 'idle' && <Note style={{ color: color.text }}>{note}</Note>}
      {heard && Object.keys(heard.texts).length > 1 && voice === 'idle' && (
        <>
          <Note>{t.heardAs}</Note>
          <Choices value={heard.as} options={LANGUAGES.filter(([code]) => heard.texts[code])}
            onChange={(as) => { setHeard({ ...heard, as }); onChangeText(join(heard.before, heard.texts[as] ?? '')); onLanguage(as); }} />
        </>
      )}
      {settings.voice_enabled && voice === 'idle' && !note && <Note style={{ fontSize: 14, lineHeight: 20 }}>{t.voiceNote}</Note>}
    </View>
  );
}

const useStyles = themed((color) => ({
  mic: { position: 'absolute', right: 10, top: 43, width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderColor: 'transparent', backgroundColor: color.foam, alignItems: 'center', justifyContent: 'center' },
  bar: { borderWidth: 1, borderColor: color.line, borderRadius: 24, backgroundColor: color.raised, padding: 6 },
}));
