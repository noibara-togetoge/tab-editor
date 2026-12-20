import type { InstrumentId } from '../types/score';

/**
 * High-craft Extended Karplus-Strong Physical Modeling Guitar Synthesizer.
 * Produces rich, warm, plucked guitar timbres with pick-position comb filtering,
 * instrument-specific damping, acoustic body resonance, or electric amp saturation.
 * Works 100% offline with zero external samples, and powers OfflineAudioContext WAV export!
 */

const bufferCache = new Map<string, AudioBuffer>();

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface SynthProfile {
  pickPosition: number; // 0.08..0.35
  brightness: number; // 0.1..0.95 (lowpass filter blend)
  decayFactor: number; // 0.992..0.9992
  bodyResonance: number; // 0..1
  drive: number; // 0..12
  attackNoise: number; // 0..1
  sustainScale: number;
}

const PROFILES: Record<InstrumentId, SynthProfile> = {
  acoustic_steel: {
    pickPosition: 0.16,
    brightness: 0.68,
    decayFactor: 0.9978,
    bodyResonance: 0.55,
    drive: 0,
    attackNoise: 0.35,
    sustainScale: 1.35,
  },
  acoustic_nylon: {
    pickPosition: 0.28,
    brightness: 0.42,
    decayFactor: 0.9968,
    bodyResonance: 0.72,
    drive: 0,
    attackNoise: 0.18,
    sustainScale: 1.2,
  },
  electric_clean: {
    pickPosition: 0.21,
    brightness: 0.62,
    decayFactor: 0.9984,
    bodyResonance: 0.18,
    drive: 0.8,
    attackNoise: 0.22,
    sustainScale: 1.5,
  },
  electric_jazz: {
    pickPosition: 0.32,
    brightness: 0.36,
    decayFactor: 0.9978,
    bodyResonance: 0.32,
    drive: 0.6,
    attackNoise: 0.14,
    sustainScale: 1.4,
  },
  electric_crunch: {
    pickPosition: 0.17,
    brightness: 0.72,
    decayFactor: 0.9988,
    bodyResonance: 0.12,
    drive: 4.5,
    attackNoise: 0.3,
    sustainScale: 1.65,
  },
  electric_distortion: {
    pickPosition: 0.14,
    brightness: 0.8,
    decayFactor: 0.9991,
    bodyResonance: 0.08,
    drive: 9.0,
    attackNoise: 0.35,
    sustainScale: 1.85,
  },
  electric_bass: {
    pickPosition: 0.26,
    brightness: 0.34,
    decayFactor: 0.9982,
    bodyResonance: 0.28,
    drive: 0.9,
    attackNoise: 0.15,
    sustainScale: 1.4,
  },
};

export function createPluckedStringBuffer(
  ctx: BaseAudioContext,
  midi: number,
  instrument: InstrumentId,
  durationSec: number,
  options?: { palmMute?: boolean; dead?: boolean; harmonic?: boolean },
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const profile = PROFILES[instrument] ?? PROFILES.acoustic_steel;
  const effectiveMidi = instrument === 'electric_bass' ? midi - 12 : midi;
  const freq = Math.max(36, Math.min(2600, midiToFreq(effectiveMidi)));

  const clampedDur = Math.max(0.18, Math.min(4.2, durationSec * profile.sustainScale + 0.35));
  const cacheKey = `${sampleRate}_${instrument}_${effectiveMidi}_${Math.round(clampedDur * 10)}_${options?.palmMute ? 1 : 0}_${options?.dead ? 1 : 0}_${options?.harmonic ? 1 : 0}`;
  const cached = bufferCache.get(cacheKey);
  if (cached && !(ctx instanceof OfflineAudioContext)) {
    return cached;
  }

  const totalSamples = Math.floor(sampleRate * clampedDur);
  const buffer = ctx.createBuffer(1, totalSamples, sampleRate);
  const out = buffer.getChannelData(0);

  const periodFloat = sampleRate / freq;
  const delayLen = Math.max(8, Math.round(periodFloat));
  const ring = new Float32Array(delayLen);

  // Deterministic pseudo-random excitation so cached/offline renders are consistent & rich
  let seed = (effectiveMidi * 2654435761) >>> 0;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  // Create smoothed noise burst excitation shaped by pick stiffness
  let lp = 0;
  const excAlpha = options?.dead ? 0.18 : 0.25 + profile.brightness * 0.55;
  for (let i = 0; i < delayLen; i++) {
    const white = nextRand();
    lp = lp + excAlpha * (white - lp);
    // Add slight sine fundamental warmth for rich body
    const fundamental = Math.sin((2 * Math.PI * i) / delayLen) * (options?.harmonic ? 0.55 : 0.24);
    ring[i] = lp * (options?.harmonic ? 0.45 : 0.88) + fundamental;
  }

  // Pick-position comb filter: simulates plucking point along the string length
  const pickOffset = Math.max(1, Math.floor(delayLen * profile.pickPosition));
  const combed = new Float32Array(delayLen);
  for (let i = 0; i < delayLen; i++) {
    combed[i] = ring[i] - 0.62 * ring[(i + pickOffset) % delayLen];
  }
  ring.set(combed);

  // Remove DC offset
  let mean = 0;
  for (let i = 0; i < delayLen; i++) mean += ring[i];
  mean /= delayLen;
  for (let i = 0; i < delayLen; i++) ring[i] -= mean;

  // Compute frequency-compensated decay so high & low strings decay musically
  const freqScale = Math.pow(freq / 220, 0.22);
  let decay = Math.pow(profile.decayFactor, freqScale);
  if (options?.palmMute) decay = Math.min(decay, 0.962);
  if (options?.dead) decay = 0.89;

  const blend = options?.palmMute ? 0.25 : 0.32 + profile.brightness * 0.45;
  const releaseStart = Math.floor(sampleRate * Math.max(0.06, durationSec));

  let ptr = 0;
  let prev = ring[delayLen - 1];
  let body1 = 0;
  let body2 = 0;
  let cabLp = 0;

  for (let i = 0; i < totalSamples; i++) {
    const curr = ring[ptr];
    // Karplus-Strong lowpass averaging with brightness blend
    const nextVal = (curr * blend + prev * (1 - blend)) * decay;
    ring[ptr] = nextVal;
    prev = curr;
    ptr = (ptr + 1) % delayLen;

    let sample = curr;

    // Acoustic guitar wood body resonance (subtle resonant band boost around low-mid)
    if (profile.bodyResonance > 0.05) {
      body1 = body1 * 0.985 + sample * 0.015;
      body2 = body2 * 0.94 + (sample - body1) * 0.06;
      sample = sample * 0.84 + body2 * profile.bodyResonance * 1.45;
    }

    // Electric amp asymmetric tube saturation + speaker cab lowpass
    if (profile.drive > 0.2) {
      const driven = sample * (1 + profile.drive * 0.75);
      // Warm soft-clipping tanh curve
      const sat = Math.tanh(driven + 0.08 * driven * driven);
      cabLp = cabLp * 0.68 + sat * 0.32;
      sample = cabLp * 0.78;
    }

    // Smooth 3ms attack de-click
    if (i < 128) {
      sample *= i / 128;
    }

    // Smooth release tail after note duration
    if (i > releaseStart) {
      const releaseProgress = (i - releaseStart) / Math.max(1, totalSamples - releaseStart);
      sample *= Math.pow(1 - releaseProgress, 1.8);
    }

    out[i] = Math.max(-0.98, Math.min(0.98, sample * 1.15));
  }

  if (!(ctx instanceof OfflineAudioContext)) {
    if (bufferCache.size > 220) {
      const firstKey = bufferCache.keys().next().value;
      if (firstKey) bufferCache.delete(firstKey);
    }
    bufferCache.set(cacheKey, buffer);
  }

  return buffer;
}

/**
 * Synthesizes a lush stereo studio room / hall reverb impulse response buffer
 */
export function createStudioReverbIR(
  ctx: BaseAudioContext,
  durationSec = 1.6,
  decay = 2.6,
): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * durationSec);
  const ir = ctx.createBuffer(2, length, rate);

  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    let seed = ch === 0 ? 123456789 : 987654321;
    let lp = 0;
    for (let i = 0; i < length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const white = (seed / 0xffffffff) * 2 - 1;
      const env = Math.pow(1 - i / length, decay);
      // Warm damped reverb tail
      lp = lp * 0.62 + white * 0.38;
      // Soft early pre-delay taper
      const pre = i < rate * 0.015 ? i / (rate * 0.015) : 1;
      data[i] = lp * env * pre * 0.55;
    }
  }
  return ir;
}
