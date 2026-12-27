import { Audio } from 'expo-av';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api, ApiError, type Heard } from './api';
import { useApp } from './app-state';
import { discard, finishRecording, MAX_RECORDING_SECONDS, pauseRecording, resumeRecording, startRecording, stopAll } from './audio';

type Voice = 'idle' | 'recording' | 'paused' | 'transcribing';

/** Records what she says and gives the words to `onHeard`. The recording never stays on the phone. */
export function useVoice(onHeard: (heard: Heard) => void) {
  const { t, language, withoutLocking } = useApp();
  const [voice, setVoice] = useState<Voice>('idle');
  const [seconds, setSeconds] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const here = useRef(true);
  const deliver = useRef(onHeard);
  useEffect(() => { deliver.current = onHeard; });
  useEffect(() => {
    here.current = true;
    return () => { here.current = false; void stopAll(); };
  }, []);

  // Leaving the app stops the recording. With App lock off this page is still here when she comes back.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') setVoice((now) => (now === 'recording' || now === 'paused' ? 'idle' : now));
    });
    return () => subscription.remove();
  }, []);

  const finish = useCallback(async () => {
    setVoice('transcribing');
    const file = await finishRecording();
    try {
      if (!file) throw new ApiError(0);
      const result = await api.transcribe(file, language);
      if (!here.current) return;
      deliver.current(result);
      setNote(t.checkText);
    } catch (e) {
      if (here.current) setNote(e instanceof ApiError && e.status === 422 ? t.nothingHeard : t.voiceFailed);
    } finally {
      await discard(file);
      if (here.current) setVoice('idle');
    }
  }, [language, t]);

  // Counts only the time the microphone is on. A pause does not use it up.
  useEffect(() => {
    if (voice !== 'recording') return;
    if (seconds >= MAX_RECORDING_SECONDS) { void finish(); return; }
    const timer = setTimeout(() => setSeconds(seconds + 1), 1000);
    return () => clearTimeout(timer);
  }, [voice, seconds, finish]);

  async function pause() {
    try {
      if (voice === 'paused') { await resumeRecording(); setVoice('recording'); }
      else { await pauseRecording(); setVoice('paused'); }
    } catch { void finish(); } // some old phones cannot pause: keep what she has said
  }

  async function start() {
    if (voice !== 'idle') return;
    setNote(null);
    try {
      const { granted } = await withoutLocking(() => Audio.requestPermissionsAsync());
      if (!granted) return setNote(t.micDenied);
      await startRecording();
      if (here.current) { setSeconds(0); setVoice('recording'); }
    } catch { setNote(t.voiceFailed); }
  }

  return { voice, seconds, note, setNote, start, pause, finish };
}
