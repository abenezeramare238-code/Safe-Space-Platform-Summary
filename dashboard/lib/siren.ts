/** One loop of each sound, in seconds and as a wave from -1 to 1 at a moment in that loop. All of them are loud and never fade out. */
const wave = (phase: number) => (Math.sin(phase) + 0.4 * Math.sin(3 * phase)) * 0.45; // the overtone carries on small laptop speakers
const TAU = 2 * Math.PI;
/** Softens the first and last hundredth of a second of a tone, which would click otherwise. */
const edge = (at: number, length: number) => Math.max(0, Math.min(1, at * 100, (length - at) * 100));

interface Sound { label: string; seconds: number; /** Pitch at a moment, for sounds that glide or change */ pitch: (at: number) => number; level: (at: number) => number }

export const SOUNDS = {
  siren: { label: "Siren (two tones)", seconds: 1, pitch: (at) => (at < 0.5 ? 960 : 720), level: (at) => edge(at % 0.5, 0.5) },
  beeps: { label: "Fast beeps", seconds: 0.8, pitch: () => 1150, level: (at) => (at < 0.48 ? 1.7 * edge(at % 0.16, 0.1) : 0) },
  rising: { label: "Rising tone", seconds: 1.1, pitch: (at) => 500 + 900 * Math.min(1, at), level: (at) => edge(at, 1) },
  horn: { label: "Deep horn", seconds: 1.2, pitch: () => 330, level: (at) => 1.2 * edge(at, 0.85) },
  bell: { label: "Ringing bell", seconds: 1, pitch: () => 1320, level: (at) => 1.9 * (0.25 + 0.75 * Math.exp(-3 * (at % 0.25) / 0.25)) * edge(at, 1) },
} satisfies Record<string, Sound>;
export type SoundName = keyof typeof SOUNDS | "custom";

const LONGEST = 30; // seconds
export class UnusableAudio extends Error {}

/** The alarm. It plays from a buffer, so it keeps going in a background tab. */
class Siren {
  private context: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;

  private ensure(): AudioContext {
    this.context ??= new AudioContext();
    return this.context;
  }

  /** Browsers stay silent until the person has clicked or typed on the page. */
  get ready(): boolean {
    return this.context?.state === "running";
  }

  async unlock(): Promise<boolean> {
    const context = this.ensure();
    if (context.state !== "running") await context.resume().catch(() => undefined);
    return this.ready;
  }

  private name: SoundName = "siren";
  /** The admin's own file, ready to play. Until it is ready, the siren rings instead. */
  private custom: AudioBuffer | null = null;
  private version: string | null = null;

  /** Chosen by the admin. An alarm that is already ringing keeps its sound. */
  choose(name: string, version: string | null, load: () => Promise<ArrayBuffer>): void {
    if (name in SOUNDS || name === "custom") this.name = name as SoundName;
    if (name !== "custom" || !version || version === this.version) return;
    this.version = version;
    load().then((bytes) => this.use(bytes)).catch(() => {
      // Try again at the next look, unless a newer file came in between.
      if (this.version === version) this.version = null;
    });
  }

  /** Reads an audio file and makes it as loud as the built-in sounds. Refuses one that nobody would hear. */
  async use(bytes: ArrayBuffer): Promise<void> {
    const context = this.ensure();
    const file = await context.decodeAudioData(bytes).catch(() => { throw new UnusableAudio("This browser cannot play the file. Try an MP3 or WAV file."); });
    if (file.duration < 0.2) throw new UnusableAudio("The sound is too short.");
    const length = Math.min(file.length, Math.round(LONGEST * file.sampleRate));
    const buffer = context.createBuffer(1, length, file.sampleRate);
    const data = buffer.getChannelData(0);
    for (let c = 0; c < file.numberOfChannels; c++) {
      const channel = file.getChannelData(c);
      for (let i = 0; i < length; i++) data[i] += channel[i] / file.numberOfChannels;
    }
    let energy = 0;
    for (const v of data) energy += v * v;
    const loudness = Math.sqrt(energy / length);
    if (loudness < 0.004) throw new UnusableAudio("This file is almost silent, so nobody would hear the alarm.");
    // Peaks above full volume are rounded off, not cut, which keeps short knocks from crackling.
    const gain = 0.38 / loudness;
    for (let i = 0; i < length; i++) data[i] = Math.tanh(data[i] * gain);
    this.custom = buffer;
  }

  private buffer(context: AudioContext, name: SoundName): AudioBuffer {
    if (name === "custom" && this.custom) return this.custom;
    const { sampleRate } = context;
    const { seconds, pitch, level }: Sound = SOUNDS[name === "custom" ? "siren" : name];
    const buffer = context.createBuffer(1, Math.round(sampleRate * seconds), sampleRate);
    const data = buffer.getChannelData(0);
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      phase += (TAU * pitch(i / sampleRate)) / sampleRate;
      data[i] = wave(phase) * level(i / sampleRate);
    }
    return buffer;
  }

  start(name = this.name): void {
    if (this.source) return;
    const context = this.ensure();
    this.source = context.createBufferSource();
    this.source.buffer = this.buffer(context, name);
    this.source.loop = true;
    this.source.connect(context.destination);
    this.source.start();
  }

  stop(): void {
    this.source?.stop();
    this.source?.disconnect();
    this.source = null;
  }

  /** Plays a sound for a moment. Another press while a test runs starts the new one. */
  async test(name = this.name): Promise<void> {
    if (this.keep || !(await this.unlock())) return;
    this.stop();
    this.start(name);
    const playing = this.source;
    setTimeout(() => { if (this.source === playing && !this.keep) this.stop(); }, name === "custom" ? 5000 : 2500);
  }

  /** Set while a real alarm is open, so the end of a test cannot silence it. */
  keep = false;
}

export const siren = new Siren();
