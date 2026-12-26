import { Audio } from 'expo-av';
import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { CallButtons, OfflineCard, useEmergency } from '@/components/help';
import { Recorder } from '@/components/recorder';
import { Body, Button, Card, Choices, Icon, Note, Screen, Title, Working } from '@/components/ui';
import { api, ApiError, type Faq, type Language } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { discard, finishRecording, MAX_RECORDING_SECONDS, pauseRecording, play, resumeRecording, startRecording, stopAll } from '@/lib/audio';
import { MAX_SAVED, toHistory, type Message } from '@/lib/chat';
import { detectText } from '@/lib/language';
import * as store from '@/lib/store';
import { LANGUAGES } from '@/lib/strings';
import { ease, lift, radius, themed, useTheme, type Touch } from '@/lib/theme';

type Voice = 'idle' | 'recording' | 'paused' | 'transcribing';

export default function Advisor() {
  const { t, language, contacts, faqs, settings, withoutLocking } = useApp();
  const styles = useStyles();
  const { color } = useTheme();
  const emergency = useEmergency();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [text, setText] = useState('');
  /** Set while the text in the box came from her voice. */
  const [heard, setHeard] = useState<Partial<Record<Language, string>> | null>(null);
  const [spoken, setSpoken] = useState<Language | null>(null);
  const [thinking, setThinking] = useState(false);
  const [failure, setFailure] = useState<{ offline: boolean; danger: boolean } | null>(null);
  const [voice, setVoice] = useState<Voice>('idle');
  const [seconds, setSeconds] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState<{ id: string; loading: boolean } | null>(null);
  const [declined, setDeclined] = useState<string | null>(null);
  const list = useRef<ScrollView>(null);
  const here = useRef(true);

  useEffect(() => {
    here.current = true;
    void store.read<Message[]>('chat', []).then((saved) => here.current && setMessages(saved));
    return () => { here.current = false; void stopAll(); };
  }, []);

  const save = useCallback((next: Message[]) => {
    const kept = next.slice(-MAX_SAVED);
    if (here.current) setMessages(kept);
    void store.write('chat', kept);
  }, []);

  async function send(retry = false) {
    const all = messages ?? [];
    const last = all.at(-1);
    const message = retry && last?.role === 'user' ? last.text : text.trim();
    if (!message || thinking) return;
    const before = retry ? all.slice(0, -1) : all;
    // She is answered in the language she used, whatever language the buttons are in.
    const asked = retry && last ? last.language : spoken ?? detectText(message, language);
    const mine: Message = { id: Crypto.randomUUID(), role: 'user', text: message, language: asked };
    save([...before, mine]);
    setText(''); setHeard(null); setSpoken(null); setNote(null); setFailure(null); setThinking(true);
    try {
      const r = await api.chat(message, asked, toHistory(before, 12));
      save([...before, { ...mine, modelText: r.model_user_text }, {
        id: Crypto.randomUUID(), role: 'assistant', text: r.reply, language: r.reply_language, modelText: r.model_reply_text,
        sources: r.sources, offerReport: r.offer_report, danger: r.show_emergency,
        untranslated: r.reply_language !== asked,
      }]);
    } catch (e) {
      const error = e instanceof ApiError ? e : new ApiError(0);
      if (here.current) setFailure({ offline: error.status === 0, danger: error.showEmergency });
    }
    if (here.current) setThinking(false);
  }

  const answerFaq = (faq: Faq) => save([...(messages ?? []),
    { id: Crypto.randomUUID(), role: 'user', text: faq.question, language: faq.language },
    { id: Crypto.randomUUID(), role: 'assistant', text: faq.answer, language: faq.language }]);

  const stopRecording = useCallback(async () => {
    setVoice('transcribing');
    const file = await finishRecording();
    try {
      if (!file) throw new ApiError(0);
      const result = await api.transcribe(file, language);
      if (!here.current) return;
      setText(result.text);
      setSpoken(result.language);
      setHeard({ ...result.others, [result.language]: result.text });
      setNote(t.checkText);
    } catch (e) {
      if (here.current) setNote(e instanceof ApiError && e.status === 422 ? t.nothingHeard : t.voiceFailed);
    } finally {
      // Whatever happened, the recording does not stay on the phone.
      await discard(file);
      if (here.current) setVoice('idle');
    }
  }, [language, t]);

  // Counts only the time the microphone is on. A pause does not use it up.
  useEffect(() => {
    if (voice !== 'recording') return;
    if (seconds >= MAX_RECORDING_SECONDS) { void stopRecording(); return; }
    const timer = setTimeout(() => setSeconds(seconds + 1), 1000);
    return () => clearTimeout(timer);
  }, [voice, seconds, stopRecording]);

  async function onPause() {
    try {
      if (voice === 'paused') { await resumeRecording(); setVoice('recording'); }
      else { await pauseRecording(); setVoice('paused'); }
    } catch { void stopRecording(); } // some old phones cannot pause: keep what she has said
  }

  async function onMic() {
    if (voice !== 'idle') return;
    setNote(null); setSpeaking(null);
    try {
      const { granted } = await withoutLocking(() => Audio.requestPermissionsAsync());
      if (!granted) return setNote(t.micDenied);
      await startRecording();
      if (here.current) { setSeconds(0); setVoice('recording'); }
    } catch { setNote(t.voiceFailed); }
  }

  async function onPlay(m: Message) {
    if (speaking?.id === m.id) { setSpeaking(null); return stopAll(); }
    const ended = () => here.current && setSpeaking((s) => (s?.id === m.id ? null : s));
    setSpeaking({ id: m.id, loading: true });
    try {
      await play(m.text, m.language, ended);
      if (here.current) setSpeaking((s) => (s?.id === m.id ? { id: m.id, loading: false } : s));
    } catch { ended(); if (here.current) setNote(t.playFailed); }
  }

  const canReport = !!messages?.some((m) => m.role === 'user' && m.modelText);
  const last = messages?.at(-1);
  const waitingForRetry = failure && last?.role === 'user';

  const composer = (
    <View style={styles.composer}>
      {voice === 'transcribing' && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 4 }}><ActivityIndicator color={color.brand} /><Note>{t.transcribing}</Note></View>}
      {note && <Note style={{ color: color.text }}>{note}</Note>}
      {spoken && heard && Object.keys(heard).length > 1 && voice === 'idle' && (
        <>
          <Note>{t.heardAs}</Note>
          <Choices value={spoken} options={LANGUAGES.filter(([code]) => heard[code])} onChange={(code) => { setSpoken(code); setText(heard[code] ?? ''); }} />
        </>
      )}
      {voice === 'recording' || voice === 'paused' ? (
        <Recorder paused={voice === 'paused'} seconds={seconds} onPause={onPause} onSend={stopRecording} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          {settings.voice_enabled && (
            <Pressable accessibilityRole="button" accessibilityLabel={t.record} disabled={voice !== 'idle' || thinking} onPress={onMic} style={(touch: Touch) => [styles.round, ease, lift(color, touch)]}>
              <Icon name="microphone" size={28} color={color.onFoam} />
            </Pressable>
          )}
          <TextInput value={text} onChangeText={(value) => { setText(value); if (!value.trim()) { setSpoken(null); setHeard(null); } }} multiline maxLength={2000} editable={voice === 'idle'}
            accessibilityLabel={t.chatPlaceholder} placeholder={voice === 'transcribing' ? t.transcribing : t.chatPlaceholder} placeholderTextColor={color.soft}
            autoComplete="off" importantForAutofill="no" autoCorrect={false} spellCheck={false} style={styles.input} />
          <Pressable accessibilityRole="button" accessibilityLabel={t.send} accessibilityState={{ disabled: !text.trim() || thinking }}
            disabled={!text.trim() || thinking} onPress={() => send()} style={(touch: Touch) => [styles.round, ease, { backgroundColor: color.brand, opacity: text.trim() && !thinking ? 1 : 0.45 }, lift(color, touch)]}>
            <Icon name="send" size={26} color={color.onBrand} />
          </Pressable>
        </View>
      )}
    </View>
  );

  return (
    <Screen scroll={false} cover={emergency.cover} footer={composer}>
      <ScrollView ref={list} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => { if (messages?.length) list.current?.scrollToEnd({ animated: false }); }}>
        {/* Inside the list, so it scrolls away with the chat */}
        <Title>{t.advisor}</Title>
        <Card tone="soft"><Body style={{ color: color.onFoam }}>{t.chatHello}</Body><Note style={{ color: color.onFoam }}>{t.chatNoNames}</Note></Card>
        {messages?.length === 0 && faqs.length > 0 && (
          <View style={{ gap: 8 }}>
            <Body style={{ fontWeight: '700' }}>{t.chatCommon}</Body>
            {faqs.slice(0, 8).map((f) => (
              <Pressable key={f.id} accessibilityRole="button" onPress={() => answerFaq(f)}
                style={(touch: Touch) => [styles.faq, ease, (touch.hovered || touch.focused) && { borderColor: color.brand, backgroundColor: color.raised }, lift(color, touch)]}><Body>{f.question}</Body></Pressable>
            ))}
          </View>
        )}
        {messages?.map((m) => (
          <View key={m.id} style={{ gap: 10 }}>
            <View style={[styles.bubble, m.role === 'user' ? styles.mine : styles.theirs]}>
              <Text style={[styles.bubbleText, m.role === 'user' && { color: color.onFoam }]}>{m.text}</Text>
              {!!m.sources?.length && <Note>{t.source}: {m.sources.join('; ')}</Note>}
              {m.role === 'assistant' && (settings.voice_enabled || m.language === 'en') && (
                <Pressable accessibilityRole="button" accessibilityLabel={speaking?.id === m.id ? t.stop : t.play} onPress={() => onPlay(m)} style={styles.play}>
                  <Icon name={speaking?.id === m.id ? 'stop-circle' : 'play-circle'} size={30} color={color.brand} />
                  <Text style={styles.playText}>{speaking?.id !== m.id ? t.play : speaking.loading ? t.loadingVoice : t.stop}</Text>
                </Pressable>
              )}
              {m.untranslated && <Note>{t.amharicOnly}</Note>}
            </View>
            {m.offerReport && m === last && declined !== m.id && (
              <Card>
                <Body style={{ fontWeight: '700' }}>{t.askReport}</Body>
                <Button label={t.yes} onPress={() => router.push('/guided-report')} />
                <Button kind="soft" label={t.no} onPress={() => setDeclined(m.id)} />
              </Card>
            )}
            {m.danger && (
              <Card tone="sos">
                <Body style={{ fontWeight: '700' }}>{t.dangerTitle}</Body>
                <Button kind="sos" icon="alert" label={t.getHelp} onPress={emergency.ask} />
              </Card>
            )}
          </View>
        ))}
        {thinking && <Working label={t.thinking} />}
        {failure?.offline && <OfflineCard onSms={emergency.smsOnly} onRetry={waitingForRetry ? () => send(true) : undefined} />}
        {failure && !failure.offline && (
          <Card tone="soft">
            <Body style={{ color: color.onFoam }}>{t.aiFailed}</Body>
            {waitingForRetry && <Button icon="refresh" label={t.tryAgain} onPress={() => send(true)} />}
            <Button kind="soft" icon="file-document-edit-outline" label={t.writeReport} onPress={() => router.push('/contact')} />
            <CallButtons contacts={contacts} />
          </Card>
        )}
        {canReport && !thinking && !failure && !(last?.offerReport && declined !== last.id) && (
          <Button kind="soft" icon="file-document-edit-outline" label={t.reportThis} onPress={() => router.push('/guided-report')} />
        )}
        {/* Last, because the list opens at its end: help must be in view. */}
        {failure?.danger && (
          <Card tone="sos">
            <Body style={{ fontWeight: '700' }}>{t.dangerTitle}</Body>
            <Button kind="sos" icon="alert" label={t.getHelp} onPress={emergency.ask} />
          </Card>
        )}
      </ScrollView>
    </Screen>
  );
}

const useStyles = themed((color) => ({
  list: { padding: 16, gap: 14 },
  faq: { minHeight: 56, justifyContent: 'center', borderRadius: 16, borderWidth: 2, borderColor: color.line, backgroundColor: color.card, paddingHorizontal: 16, paddingVertical: 10 },
  bubble: { maxWidth: '90%', borderRadius: radius, borderWidth: 1, borderColor: color.line, padding: 14, gap: 8 },
  mine: { alignSelf: 'flex-end', backgroundColor: color.foam, borderBottomRightRadius: 6 },
  theirs: { alignSelf: 'flex-start', backgroundColor: color.card, borderBottomLeftRadius: 6 },
  bubbleText: { fontSize: 18, lineHeight: 27, color: color.text },
  play: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, alignSelf: 'flex-start', paddingRight: 12 },
  playText: { fontSize: 17, fontWeight: '700', color: color.brand },
  composer: { borderWidth: 1, borderColor: color.line, borderRadius: 24, backgroundColor: color.card, padding: 8, gap: 8, width: '95%', maxWidth: 928, alignSelf: 'center', marginBottom: 8 },
  round: { width: 56, height: 56, borderRadius: 28, backgroundColor: color.foam, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minHeight: 56, maxHeight: 140, borderRadius: 18, borderWidth: 2, borderColor: color.control, paddingHorizontal: 14, paddingVertical: 14, fontSize: 18, color: color.text, backgroundColor: color.card },
}));
