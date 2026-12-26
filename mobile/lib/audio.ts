/** Recording and playback. `stopAll` silences everything and deletes the audio files. */
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system/legacy';
import * as Speech from 'expo-speech';
import { api, type Language } from './api';
import { toBase64 } from './bytes';

export const MAX_RECORDING_MS = 120_000;
const CLIP_DIR = `${FileSystem.cacheDirectory}s/`;

// 16 kHz mono speech at 32 kbit/s: about 240 kB a minute, which suits a slow connection.
const VOICE: Audio.RecordingOptions = {
  isMeteringEnabled: false,
  android: {
    extension: '.m4a', outputFormat: Audio.AndroidOutputFormat.MPEG_4,
    audioEncoder: Audio.AndroidAudioEncoder.AAC, sampleRate: 16000, numberOfChannels: 1, bitRate: 32000,
  },
  ios: {
    extension: '.m4a', outputFormat: Audio.IOSOutputFormat.MPEG4AAC, audioQuality: Audio.IOSAudioQuality.MEDIUM,
    sampleRate: 16000, numberOfChannels: 1, bitRate: 32000,
    linearPCMBitDepth: 16, linearPCMIsBigEndian: false, linearPCMIsFloat: false,
  },
  web: { mimeType: 'audio/webm', bitsPerSecond: 32000 },
};

let recording: Audio.Recording | null = null;
let sound: Audio.Sound | null = null;
let clip: string | null = null;
/** Raised by every stop, so audio that finishes loading after Exit is thrown away. */
let turn = 0;

export const discard = (uri: string | null) =>
  uri ? FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined) : Promise.resolve();

export async function startRecording(): Promise<void> {
  await stopAll();
  const mine = turn;
  await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
  const { recording: started } = await Audio.Recording.createAsync(VOICE);
  if (mine !== turn) {
    await started.stopAndUnloadAsync().catch(() => undefined);
    await discard(started.getURI());
    return;
  }
  recording = started;
}

/** Returns the file. The caller must `discard` it as soon as it has been sent. */
export async function finishRecording(): Promise<string | null> {
  const current = recording;
  recording = null;
  if (!current) return null;
  await current.stopAndUnloadAsync().catch(() => undefined);
  await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true });
  return current.getURI();
}

export async function stopAll(): Promise<void> {
  turn += 1;
  const [oldSound, oldRecording, oldClip] = [sound, recording, clip];
  sound = null; recording = null; clip = null;
  void Speech.stop();
  await Promise.all([
    oldSound?.unloadAsync().catch(() => undefined),
    oldRecording?.stopAndUnloadAsync().catch(() => undefined),
  ]);
  await Promise.all([discard(oldRecording?.getURI() ?? null), discard(oldClip)]);
}

export async function play(text: string, language: Language, onEnd: () => void): Promise<void> {
  await stopAll();
  const mine = turn;
  if (language === 'en') {
    // Addis AI has no English voice, so the phone's own voice reads English.
    Speech.speak(text, { language: 'en-US', rate: 0.9, onDone: onEnd, onStopped: onEnd, onError: onEnd });
    return;
  }
  const bytes = await api.speech(text, language);
  if (mine !== turn) return;
  const file = `${CLIP_DIR}${mine}.mp3`;
  await FileSystem.makeDirectoryAsync(CLIP_DIR, { intermediates: true });
  await FileSystem.writeAsStringAsync(file, toBase64(bytes), { encoding: 'base64' });
  await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true });
  const { sound: loaded } = await Audio.Sound.createAsync({ uri: file });
  if (mine !== turn) {
    await loaded.unloadAsync();
    return discard(file);
  }
  sound = loaded;
  clip = file;
  loaded.setOnPlaybackStatusUpdate((status) => {
    if (status.isLoaded && status.didJustFinish) { onEnd(); void stopAll(); }
  });
  await loaded.playAsync();
}

/** Clears recordings that a crash or a killed app may have left behind. */
export async function removeLeftovers(): Promise<void> {
  for (const folder of ['s/', 'AV/', 'Audio/']) {
    await FileSystem.deleteAsync(FileSystem.cacheDirectory + folder, { idempotent: true }).catch(() => undefined);
  }
}
