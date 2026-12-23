/** Records one utterance: waits for speech, stops itself when you stop talking, returns a small WAV. */

export type Recording = { kind: 'audio'; wav: Blob } | { kind: 'silence' } | { kind: 'cancelled' };

export interface Recorder {
  result: Promise<Recording>;
  /** Finish now and use what was said. */
  stop(): void;
  cancel(): void;
}

const RATE = 16000;
const WAIT_FOR_SPEECH = 6;
const MAX_SPEECH = 9;
const TAIL_SILENCE = 0.85;
const PADDING = 0.25;

export class MicError extends Error {
  constructor(public reason: 'denied' | 'missing') {
    super(reason);
  }
}

export async function record(onLevel: (level: number, speaking: boolean) => void): Promise<Recorder> {
  if (!navigator.mediaDevices?.getUserMedia) throw new MicError('missing');
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch (e) {
    const name = (e as DOMException).name;
    throw new MicError(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'missing');
  }
  const ctx = new AudioContext();
  try {
    await ctx.resume();
    await ctx.audioWorklet.addModule('/pcm-worklet.js');
  } catch {
    stream.getTracks().forEach((t) => t.stop());
    void ctx.close();
    throw new MicError('missing');
  }
  const source = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, 'pcm', { numberOfOutputs: 0 });
  source.connect(node);

  const detector = new SpeechDetector(ctx.sampleRate);
  let finish!: (r: Recording) => void;
  const result = new Promise<Recording>((r) => (finish = r));
  let done = false;
  const end = (cancelled: boolean) => {
    if (done) return;
    done = true;
    node.port.onmessage = null;
    source.disconnect();
    stream.getTracks().forEach((t) => t.stop());
    void ctx.close();
    const speech = detector.speech();
    finish(cancelled ? { kind: 'cancelled' } : speech ? { kind: 'audio', wav: wav(resample(speech, ctx.sampleRate)) } : { kind: 'silence' });
  };
  node.port.onmessage = (e: MessageEvent<Float32Array>) => {
    const ended = detector.push(e.data);
    onLevel(detector.level, detector.speaking);
    if (ended) end(false);
  };
  return { result, stop: () => end(false), cancel: () => end(true) };
}

/** Simple loudness-based speech detection that adapts to how noisy the room is. */
export class SpeechDetector {
  level = 0;
  speaking = false;
  private frames: Float32Array[] = [];
  private samples = 0;
  private pending: number[] = [];
  private floor = 0.004;
  private startAt = -1;
  private lastLoud = -1;
  private loudRun = 0;

  constructor(private rate: number) {}

  /** Returns true when the utterance is over. */
  push(block: Float32Array): boolean {
    this.frames.push(block);
    this.samples += block.length;
    let sum = 0;
    for (const x of block) sum += x * x;
    this.pending.push(sum / block.length);
    // Judge loudness over about 20 ms at a time.
    if (this.pending.length * block.length < this.rate * 0.02) return false;
    const rms = Math.sqrt(this.pending.reduce((a, b) => a + b, 0) / this.pending.length);
    this.pending = [];
    this.level = Math.min(1, rms * 9);

    const now = this.samples / this.rate;
    const loud = rms > Math.max(0.01, this.floor * 3);
    if (!loud) this.floor = this.floor * 0.95 + rms * 0.05;
    this.loudRun = loud ? this.loudRun + 1 : 0;
    if (loud) this.lastLoud = now;
    // Three loud frames in a row, so a tap or a click doesn't count as talking.
    if (!this.speaking && this.loudRun >= 3) {
      this.speaking = true;
      this.startAt = now - 0.06;
    }
    if (!this.speaking) return now > WAIT_FOR_SPEECH;
    return now - this.lastLoud > TAIL_SILENCE || now - this.startAt > MAX_SPEECH;
  }

  /** Just the talking, with a little room either side. */
  speech(): Float32Array | null {
    if (!this.speaking) return null;
    const all = new Float32Array(this.samples);
    let at = 0;
    for (const f of this.frames) {
      all.set(f, at);
      at += f.length;
    }
    const from = Math.max(0, Math.floor((this.startAt - PADDING) * this.rate));
    const to = Math.min(all.length, Math.ceil((this.lastLoud + PADDING) * this.rate));
    return all.subarray(from, to);
  }
}

export function resample(input: Float32Array, rate: number): Float32Array {
  const step = rate / RATE;
  const out = new Float32Array(Math.floor(input.length / step));
  for (let i = 0; i < out.length; i++) {
    // Averaging the samples each output covers keeps high frequencies from folding back as noise.
    const from = Math.floor(i * step);
    const to = Math.max(from + 1, Math.floor((i + 1) * step));
    let sum = 0;
    for (let j = from; j < to; j++) sum += input[j];
    out[i] = sum / (to - from);
  }
  return out;
}

export function wav(samples: Float32Array): Blob {
  const peak = samples.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  // Quiet phones get turned up, so the judge isn't marking your microphone.
  const gain = peak > 0.001 ? Math.min(12, 0.85 / peak) : 1;
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((x, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x * gain)) * 0x7fff, true));
  return new Blob([view.buffer as ArrayBuffer], { type: 'audio/wav' });
}
