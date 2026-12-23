import { describe, expect, it } from 'vitest';
import { resample, SpeechDetector, wav } from '../src/web/recorder';

const RATE = 48000;
const BLOCK = 128;
/** Builds audio from [seconds, loudness] pieces and feeds it in like a microphone would. */
function feed(pieces: [number, number][]) {
  const d = new SpeechDetector(RATE);
  let t = 0;
  for (const [secs, amp] of pieces) {
    for (let i = 0; i < (secs * RATE) / BLOCK; i++) {
      const block = Float32Array.from({ length: BLOCK }, () => Math.sin((t++ * 2 * Math.PI * 200) / RATE) * amp);
      if (d.push(block)) return { d, endedAt: t / RATE };
    }
  }
  return { d, endedAt: null };
}

describe('SpeechDetector', () => {
  it('stops shortly after you stop talking, and keeps only the talking', () => {
    const { d, endedAt } = feed([[1, 0.002], [1.2, 0.2], [3, 0.002]]);
    expect(endedAt).toBeGreaterThan(2.9);
    expect(endedAt).toBeLessThan(3.3);
    const secs = d.speech()!.length / RATE;
    expect(secs).toBeGreaterThan(1.5);
    expect(secs).toBeLessThan(1.9);
  });
  it('rides over the short gaps between words', () => {
    const { d, endedAt } = feed([[0.5, 0.002], [0.4, 0.2], [0.4, 0.002], [0.5, 0.2], [2, 0.002]]);
    expect(endedAt).toBeGreaterThan(2.4);
    expect(d.speech()!.length / RATE).toBeGreaterThan(1.6);
  });
  it('gives up on silence, and ignores a click', () => {
    const { d, endedAt } = feed([[1, 0.001], [0.02, 0.8], [8, 0.001]]);
    expect(d.speaking).toBe(false);
    expect(endedAt).toBeCloseTo(6, 0);
    expect(d.speech()).toBeNull();
  });
  it('copes with a noisy bar', () => {
    const { d, endedAt } = feed([[1.5, 0.012], [1, 0.25], [3, 0.012]]);
    expect(d.speaking).toBe(true);
    expect(endedAt).toBeLessThan(3.8);
  });
  it('cuts off a monologue', () => {
    expect(feed([[20, 0.2]]).endedAt).toBeLessThan(9.5);
  });
});

describe('wav', () => {
  it('writes a 16 kHz mono file and turns up quiet speech', async () => {
    const out = wav(resample(new Float32Array(48000).fill(0.05), 48000));
    const v = new DataView(await out.arrayBuffer());
    expect(v.byteLength).toBe(44 + 16000 * 2);
    expect(v.getUint32(24, true)).toBe(16000);
    expect(v.getInt16(1000, true)).toBeGreaterThan(0x7fff * 0.55);
  });
});
