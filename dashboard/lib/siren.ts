/** A looping two-tone siren. It plays from a buffer, so it keeps going in a background tab. */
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

  private buffer(context: AudioContext): AudioBuffer {
    const { sampleRate } = context;
    const buffer = context.createBuffer(1, sampleRate, sampleRate);
    const data = buffer.getChannelData(0);
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const position = i / sampleRate;
      phase += (2 * Math.PI * (position < 0.5 ? 960 : 720)) / sampleRate;
      const edge = Math.min(1, (position % 0.5) * 100, (0.5 - (position % 0.5)) * 100);
      // The added overtone carries on small laptop speakers.
      data[i] = (Math.sin(phase) + 0.4 * Math.sin(3 * phase)) * 0.45 * edge;
    }
    return buffer;
  }

  start(): void {
    if (this.source) return;
    const context = this.ensure();
    this.source = context.createBufferSource();
    this.source.buffer = this.buffer(context);
    this.source.loop = true;
    this.source.connect(context.destination);
    this.source.start();
  }

  stop(): void {
    this.source?.stop();
    this.source?.disconnect();
    this.source = null;
  }

  async test(): Promise<void> {
    if (this.source || !(await this.unlock())) return;
    this.start();
    const playing = this.source;
    setTimeout(() => { if (this.source === playing && !this.keep) this.stop(); }, 1500);
  }

  /** Set while a real alarm is open, so the end of a test cannot silence it. */
  keep = false;
}

export const siren = new Siren();
