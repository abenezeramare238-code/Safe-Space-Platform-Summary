import { Audio } from 'expo-av';
import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CallButtons, OfflineCard, useEmergency } from '@/components/help';
import { Body, Button, Card, Icon, Note, Screen, Working } from '@/components/ui';
import { api, ApiError, type Faq } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { discard, finishRecording, MAX_RECORDING_MS, play, startRecording, stopAll } from '@/lib/audio';
import { MAX_SAVED, toHistory, type Message } from '@/lib/chat';
import * as store from '@/lib/store';
import { color, radius } from '@/lib/theme';

type Voice = 'idle' | 'recording' | 'transcribing';

export default function Advisor() {
  const { t, language, contacts, withoutLocking } = useApp();
  const emergency = useEmergency();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [text, setText] = useState('');
  const [thinking, setThinking] = useState(false);
  const [failure, setFailure] = useState<{ offline: boolean; danger: boolean } | null>(null);
  const [voice, setVoice] = useState<Voice>('idle');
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
  useEffect(() => { api.faqs(language).then(setFaqs, () => setFaqs([])); }, [language]);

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
    const mine: Message = { id: Crypto.randomUUID(), role: 'user', text: message, language };
    save([...before, mine]);
    setText(''); setNote(null); setFailure(null); setThinking(true);
    try {
      const r = await api.chat(message, language, toHistory(before, 12));
      save([...before, { ...mine, modelText: r.model_user_text }, {
        id: Crypto.randomUUID(), role: 'assistant', text: r.reply, language: r.reply_language, modelText: r.model_reply_text,
        offerReport: r.offer_report, danger: r.show_emergency,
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
      const heard = await api.transcribe(file, language);
      if (!here.current) return;
      setText((old) => (old.trim() ? `${old.trim()} ${heard}` : heard));
      setNote(t.checkText);
    } catch {
      if (here.current) setNote(t.voiceFailed);
    } finally {
      // Whatever happened, the recording does not stay on the phone.
      await discard(file);
      if (here.current) setVoice('idle');
    }
  }, [language, t]);

  useEffect(() => {
    if (voice !== 'recording') return;
    const timer = setTimeout(stopRecording, MAX_RECORDING_MS);
    return () => clearTimeout(timer);
  }, [voice, stopRecording]);

  async function onMic() {
    if (voice === 'recording') return stopRecording();
    if (voice !== 'idle') return;
    setNote(null); setSpeaking(null);
    try {
      const { granted } = await withoutLocking(() => Audio.requestPermissionsAsync());
      if (!granted) return setNote(t.micDenied);
      await startRecording();
      if (here.current) setVoice('recording');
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
      {note && <Note style={{ color: color.plum }}>{note}</Note>}
      {voice === 'recording' ? (
        <Button kind="danger" icon="stop" label={t.recording} onPress={onMic} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t.record} disabled={voice !== 'idle' || thinking} onPress={onMic} style={styles.round}>
            <Icon name="microphone" size={28} color={color.plum} />
          </Pressable>
          <TextInput value={text} onChangeText={setText} multiline maxLength={2000} editable={voice === 'idle'}
            accessibilityLabel={t.chatPlaceholder} placeholder={voice === 'transcribing' ? t.transcribing : t.chatPlaceholder} placeholderTextColor={color.soft}
            autoComplete="off" importantForAutofill="no" autoCorrect={false} spellCheck={false} style={styles.input} />
          <Pressable accessibilityRole="button" accessibilityLabel={t.send} accessibilityState={{ disabled: !text.trim() || thinking }}
            disabled={!text.trim() || thinking} onPress={() => send()} style={[styles.round, { backgroundColor: color.plum, opacity: text.trim() && !thinking ? 1 : 0.45 }]}>
            <Icon name="send" size={26} color={color.white} />
          </Pressable>
        </View>
      )}
    </View>
  );

  return (
    <Screen title={t.advisor} scroll={false} cover={emergency.cover} footer={composer}>
      <ScrollView ref={list} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}>
        <Card tone="soft"><Body>{t.chatHello}</Body><Note>{t.chatNoNames}</Note></Card>
        {messages?.length === 0 && faqs.length > 0 && (
          <View style={{ gap: 8 }}>
            <Body style={{ fontWeight: '700' }}>{t.chatCommon}</Body>
            {faqs.slice(0, 5).map((f) => (
              <Pressable key={f.id} accessibilityRole="button" onPress={() => answerFaq(f)} style={styles.faq}><Body>{f.question}</Body></Pressable>
            ))}
          </View>
        )}
        {messages?.map((m) => (
          <View key={m.id} style={{ gap: 10 }}>
            <View style={[styles.bubble, m.role === 'user' ? styles.mine : styles.theirs]}>
              <Text style={[styles.bubbleText, m.role === 'user' && { color: color.white }]}>{m.text}</Text>
              {m.role === 'assistant' && (
                <Pressable accessibilityRole="button" accessibilityLabel={speaking?.id === m.id ? t.stop : t.play} onPress={() => onPlay(m)} style={styles.play}>
                  <Icon name={speaking?.id === m.id ? 'stop-circle' : 'play-circle'} size={30} color={color.rose} />
                  <Text style={styles.playText}>{speaking?.id !== m.id ? t.play : speaking.loading ? t.loadingVoice : t.stop}</Text>
                </Pressable>
              )}
              {m.role === 'assistant' && language !== 'am' && m.language === 'am' && m.modelText && <Note>{t.amharicOnly}</Note>}
            </View>
            {m.danger && (
              <Card tone="danger">
                <Body style={{ fontWeight: '700' }}>{t.dangerTitle}</Body>
                <Button kind="danger" icon="alert" label={t.getHelp} onPress={emergency.ask} />
              </Card>
            )}
            {m.offerReport && m === last && declined !== m.id && (
              <Card>
                <Body style={{ fontWeight: '700' }}>{t.askReport}</Body>
                <Button label={t.yes} onPress={() => router.push('/guided-report')} />
                <Button kind="soft" label={t.no} onPress={() => setDeclined(m.id)} />
              </Card>
            )}
          </View>
        ))}
        {thinking && <Working label={t.thinking} />}
        {failure?.danger && (
          <Card tone="danger">
            <Body style={{ fontWeight: '700' }}>{t.dangerTitle}</Body>
            <Button kind="danger" icon="alert" label={t.getHelp} onPress={emergency.ask} />
          </Card>
        )}
        {failure?.offline && <OfflineCard onSms={emergency.smsOnly} onRetry={waitingForRetry ? () => send(true) : undefined} />}
        {failure && !failure.offline && (
          <Card tone="soft">
            <Body>{t.aiFailed}</Body>
            {waitingForRetry && <Button icon="refresh" label={t.tryAgain} onPress={() => send(true)} />}
            <Button kind="soft" icon="file-document-edit-outline" label={t.writeReport} onPress={() => router.push('/contact')} />
            <CallButtons contacts={contacts} />
          </Card>
        )}
        {canReport && !thinking && !failure && !(last?.offerReport && declined !== last.id) && (
          <Button kind="soft" icon="file-document-edit-outline" label={t.reportThis} onPress={() => router.push('/guided-report')} />
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 14 },
  faq: { minHeight: 54, justifyContent: 'center', borderRadius: 16, borderWidth: 1, borderColor: color.line, backgroundColor: color.card, paddingHorizontal: 16, paddingVertical: 10 },
  bubble: { maxWidth: '90%', borderRadius: radius, padding: 14, gap: 8 },
  mine: { alignSelf: 'flex-end', backgroundColor: color.plum, borderBottomRightRadius: 6 },
  theirs: { alignSelf: 'flex-start', backgroundColor: color.card, borderWidth: 1, borderColor: color.line, borderBottomLeftRadius: 6 },
  bubbleText: { fontSize: 18, lineHeight: 27, color: color.text },
  play: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, alignSelf: 'flex-start', paddingRight: 12 },
  playText: { fontSize: 17, fontWeight: '700', color: color.rose },
  composer: { borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.card, padding: 12, gap: 8 },
  round: { width: 56, height: 56, borderRadius: 28, backgroundColor: color.lavender, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minHeight: 56, maxHeight: 140, borderRadius: 20, borderWidth: 1.5, borderColor: '#9C7F97', paddingHorizontal: 14, paddingVertical: 14, fontSize: 18, color: color.text, backgroundColor: color.white },
});
