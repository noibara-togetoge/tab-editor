import { Soundfont } from 'smplr';
import type { InstrumentId, Score } from '../types/score';
import { INSTRUMENT_PRESETS } from '../utils/musicTheory';
import { createPluckedStringBuffer, createStudioReverbIR } from './physicalGuitar';
import { compileScoreTimeline, type CompiledTimeline, type PlaybackNoteEvent } from './timeline';

export type AudioEngineMode = 'soundfont' | 'physical';

export interface PlaybackStateUpdate {
  isPlaying: boolean;
  currentTimeSec: number;
  totalDurationSec: number;
  activeMeasureIndex: number;
  activeBeatProgress: number; // 0..1 within active measure
}

/**
 * Studio-grade Dual-Engine Guitar Player:
 * - Loads real multi-sampled SoundFont guitars (Acoustic Steel/Nylon, Electric Clean/Jazz/Crunch/Distortion, Bass) via smplr
 * - Routes through custom studio tone EQ + stereo convolution reverb + dynamics compressor
 * - Automatically falls back to Extended Karplus-Strong physical modeling synth if offline or still loading
 * - Supports sample-accurate lookahead scheduling, metronome, looping, and instant preview notes while typing
 */
export class GuitarAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private eqLow: BiquadFilterNode | null = null;
  private eqMid: BiquadFilterNode | null = null;
  private eqHigh: BiquadFilterNode | null = null;
  private reverbNode: ConvolverNode | null = null;

  private loadedSoundfonts = new Map<InstrumentId, Soundfont>();
  private loadingPromises = new Map<InstrumentId, Promise<Soundfont | null>>();
  private currentInstrument: InstrumentId = 'acoustic_steel';
  private activeMode: AudioEngineMode = 'physical';
  private volume = 0.85;
  private reverbMix = 0.24;
  private metronomeEnabled = false;

  // Playback scheduler state
  private isPlaying = false;
  private loopEnabled = false;
  private timeline: CompiledTimeline | null = null;
  private playbackStartCtxTime = 0;
  private playbackOffsetSec = 0;
  private nextEventIdx = 0;
  private nextMetroClickIdx = 0;
  private metroClicks: Array<{ timeSec: number; accent: boolean }> = [];
  private schedulerTimer: number | null = null;
  private rafId: number | null = null;
  private activeBufferSources = new Set<AudioBufferSourceNode>();
  private onStateUpdate?: (state: PlaybackStateUpdate) => void;
  private onModeChange?: (mode: AudioEngineMode, loading: boolean) => void;

  public setCallbacks(opts: {
    onStateUpdate?: (state: PlaybackStateUpdate) => void;
    onModeChange?: (mode: AudioEngineMode, loading: boolean) => void;
  }): void {
    this.onStateUpdate = opts.onStateUpdate;
    this.onModeChange = opts.onModeChange;
  }

  public getMode(): AudioEngineMode {
    return this.activeMode;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  public setReverbMix(mix: number): void {
    this.reverbMix = Math.max(0, Math.min(0.65, mix));
    if (this.wetGain && this.dryGain && this.ctx) {
      this.wetGain.gain.setTargetAtTime(this.reverbMix, this.ctx.currentTime, 0.03);
      this.dryGain.gain.setTargetAtTime(1 - this.reverbMix * 0.35, this.ctx.currentTime, 0.03);
    }
  }

  public setMetronome(enabled: boolean): void {
    this.metronomeEnabled = enabled;
  }

  public setLoop(enabled: boolean): void {
    this.loopEnabled = enabled;
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 3.2;
      compressor.attack.value = 0.006;
      compressor.release.value = 0.16;

      this.eqLow = this.ctx.createBiquadFilter();
      this.eqLow.type = 'lowshelf';
      this.eqLow.frequency.value = 140;

      this.eqMid = this.ctx.createBiquadFilter();
      this.eqMid.type = 'peaking';
      this.eqMid.frequency.value = 1100;
      this.eqMid.Q.value = 0.9;

      this.eqHigh = this.ctx.createBiquadFilter();
      this.eqHigh.type = 'highshelf';
      this.eqHigh.frequency.value = 4200;

      this.dryGain = this.ctx.createGain();
      this.dryGain.gain.value = 1 - this.reverbMix * 0.35;

      this.wetGain = this.ctx.createGain();
      this.wetGain.gain.value = this.reverbMix;

      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = createStudioReverbIR(this.ctx, 1.55, 2.5);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      // Chain: eqLow -> eqMid -> eqHigh -> (dry + reverb wet) -> compressor -> master -> destination
      this.eqLow.connect(this.eqMid);
      this.eqMid.connect(this.eqHigh);

      this.eqHigh.connect(this.dryGain);
      this.eqHigh.connect(this.reverbNode);
      this.reverbNode.connect(this.wetGain);

      this.dryGain.connect(compressor);
      this.wetGain.connect(compressor);
      compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applyInstrumentEQ(this.currentInstrument);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private applyInstrumentEQ(instrument: InstrumentId): void {
    if (!this.eqLow || !this.eqMid || !this.eqHigh || !this.ctx) return;
    const now = this.ctx.currentTime;
    switch (instrument) {
      case 'acoustic_steel':
        this.eqLow.gain.setTargetAtTime(2.5, now, 0.04);
        this.eqMid.gain.setTargetAtTime(-1.2, now, 0.04);
        this.eqHigh.gain.setTargetAtTime(3.2, now, 0.04);
        break;
      case 'acoustic_nylon':
        this.eqLow.gain.setTargetAtTime(3.5, now, 0.04);
        this.eqMid.gain.setTargetAtTime(0.8, now, 0.04);
        this.eqHigh.gain.setTargetAtTime(-1.5, now, 0.04);
        break;
      case 'electric_clean':
        this.eqLow.gain.setTargetAtTime(1.2, now, 0.04);
        this.eqMid.gain.setTargetAtTime(-0.5, now, 0.04);
        this.eqHigh.gain.setTargetAtTime(2.8, now, 0.04);
        break;
      case 'electric_jazz':
        this.eqLow.gain.setTargetAtTime(3.0, now, 0.04);
        this.eqMid.gain.setTargetAtTime(1.5, now, 0.04);
        this.eqHigh.gain.setTargetAtTime(-4.0, now, 0.04);
        break;
      case 'electric_crunch':
        this.eqLow.gain.setTargetAtTime(2.0, now, 0.04);
        this.eqMid.gain.setTargetAtTime(3.2, now, 0.04);
        this.eqHigh.gain.setTargetAtTime(0.5, now, 0.04);
        break;
      case 'electric_distortion':
        this.eqLow.gain.setTargetAtTime(3.0, now, 0.04);
        this.eqMid.gain.setTargetAtTime(2.0, now, 0.04);
        this.eqHigh.gain.setTargetAtTime(-1.0, now, 0.04);
        break;
      case 'electric_bass':
        this.eqLow.gain.setTargetAtTime(5.0, now, 0.04);
        this.eqMid.gain.setTargetAtTime(1.0, now, 0.04);
        this.eqHigh.gain.setTargetAtTime(-3.5, now, 0.04);
        break;
    }
  }

  public async preloadInstrument(instrument: InstrumentId): Promise<void> {
    this.currentInstrument = instrument;
    const ctx = this.ensureContext();
    this.applyInstrumentEQ(instrument);

    if (this.loadedSoundfonts.has(instrument)) {
      this.activeMode = 'soundfont';
      this.onModeChange?.('soundfont', false);
      return;
    }

    if (this.loadingPromises.has(instrument)) {
      this.onModeChange?.(this.activeMode, true);
      await this.loadingPromises.get(instrument);
      return;
    }

    const preset = INSTRUMENT_PRESETS.find((p) => p.id === instrument) ?? INSTRUMENT_PRESETS[0];
    this.onModeChange?.(this.activeMode, true);

    const promise = (async (): Promise<Soundfont | null> => {
      try {
        const sf = new Soundfont(ctx, {
          instrument: preset.soundfontName,
          destination: this.eqLow ?? ctx.destination,
          volume: 112,
          decayTime: 0.45,
        });
        await Promise.race([
          sf.load,
          new Promise((_, reject) => setTimeout(() => reject(new Error('Soundfont load timeout')), 9000)),
        ]);
        this.loadedSoundfonts.set(instrument, sf);
        if (this.currentInstrument === instrument) {
          this.activeMode = 'soundfont';
          this.onModeChange?.('soundfont', false);
        }
        return sf;
      } catch {
        // Gracefully stay on physical modeling guitar synth
        if (this.currentInstrument === instrument) {
          this.activeMode = 'physical';
          this.onModeChange?.('physical', false);
        }
        return null;
      } finally {
        this.loadingPromises.delete(instrument);
      }
    })();

    this.loadingPromises.set(instrument, promise);
    await promise;
  }

  /**
   * Instant single-note preview when clicking or typing a fret
   */
  public previewNote(midi: number, instrument: InstrumentId, stringNumber = 3): void {
    const ctx = this.ensureContext();
    if (this.currentInstrument !== instrument) {
      void this.preloadInstrument(instrument);
    }
    const now = ctx.currentTime + 0.01;
    this.triggerSingleNote(
      {
        id: 'preview',
        measureIndex: 0,
        voiceIndex: 0,
        beatIndex: 0,
        stringNumber,
        fret: 0,
        midi,
        startSec: 0,
        durationSec: 1.15,
        velocity: 0.85,
      },
      now,
      instrument,
    );
  }

  private triggerSingleNote(ev: PlaybackNoteEvent, whenCtxTime: number, instrument: InstrumentId): void {
    const ctx = this.ensureContext();
    const sf = this.loadedSoundfonts.get(instrument);

    // Use Soundfont when loaded (except dead notes which sound great percussive on physical synth)
    if (sf && !ev.dead) {
      const velocityMidi = Math.max(24, Math.min(127, Math.round(ev.velocity * 115)));
      const effectiveMidi = instrument === 'electric_bass' ? Math.max(28, ev.midi - 12) : ev.midi;
      try {
        sf.start({
          note: effectiveMidi,
          time: whenCtxTime,
          duration: Math.max(0.08, ev.durationSec),
          velocity: velocityMidi,
        });
        return;
      } catch {
        // Fallback below
      }
    }

    // Physical modeling Karplus-Strong guitar note with gentle stereo string placement
    const buf = createPluckedStringBuffer(ctx, ev.midi, instrument, ev.durationSec, {
      palmMute: ev.palmMute,
      dead: ev.dead,
      harmonic: ev.harmonic,
    });
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const gain = ctx.createGain();
    gain.gain.value = ev.velocity * 0.62;

    const panner = ctx.createStereoPanner();
    // Bass strings slightly left, treble slightly right for natural acoustic image
    panner.pan.value = ((3.5 - ev.stringNumber) / 3.5) * 0.22;

    src.connect(gain);
    gain.connect(panner);
    panner.connect(this.eqLow ?? ctx.destination);

    this.activeBufferSources.add(src);
    src.onended = () => {
      this.activeBufferSources.delete(src);
    };
    src.start(whenCtxTime);
  }

  private triggerMetronomeClick(whenCtxTime: number, accent: boolean): void {
    const ctx = this.ensureContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, whenCtxTime);
    osc.frequency.exponentialRampToValueAtTime(accent ? 640 : 440, whenCtxTime + 0.032);

    gain.gain.setValueAtTime(accent ? 0.22 : 0.12, whenCtxTime);
    gain.gain.exponentialRampToValueAtTime(0.001, whenCtxTime + 0.045);

    osc.connect(gain);
    gain.connect(this.masterGain ?? ctx.destination);
    osc.start(whenCtxTime);
    osc.stop(whenCtxTime + 0.05);
  }

  private buildMetronomeClicks(timeline: CompiledTimeline): Array<{ timeSec: number; accent: boolean }> {
    const clicks: Array<{ timeSec: number; accent: boolean }> = [];
    for (const m of timeline.measures) {
      const beatDurSec = (60 / m.tempo) * (4 / m.timeSignature.denominator);
      for (let i = 0; i < m.timeSignature.numerator; i++) {
        const t = m.startSec + i * beatDurSec;
        if (t < m.endSec - 0.005) {
          clicks.push({ timeSec: t, accent: i === 0 });
        }
      }
    }
    return clicks;
  }

  public startPlayback(score: Score, startFromMeasureIndex = 0): void {
    this.stopPlayback(false);
    const ctx = this.ensureContext();
    this.currentInstrument = score.instrument;
    void this.preloadInstrument(score.instrument);

    const timeline = compileScoreTimeline(score);
    if (timeline.totalDurationSec <= 0.01) return;

    this.timeline = timeline;
    this.metroClicks = this.buildMetronomeClicks(timeline);

    const startSpan = timeline.measures[startFromMeasureIndex] ?? timeline.measures[0];
    this.playbackOffsetSec = startSpan ? startSpan.startSec : 0;
    this.playbackStartCtxTime = ctx.currentTime + 0.05;

    this.nextEventIdx = timeline.events.findIndex((e) => e.startSec >= this.playbackOffsetSec - 0.002);
    if (this.nextEventIdx < 0) this.nextEventIdx = timeline.events.length;

    this.nextMetroClickIdx = this.metroClicks.findIndex((c) => c.timeSec >= this.playbackOffsetSec - 0.002);
    if (this.nextMetroClickIdx < 0) this.nextMetroClickIdx = this.metroClicks.length;

    this.isPlaying = true;
    this.runScheduler();
    this.schedulerTimer = window.setInterval(() => this.runScheduler(), 35);
    this.runVisualLoop();
  }

  private runScheduler(): void {
    if (!this.isPlaying || !this.ctx || !this.timeline) return;

    const lookaheadSec = 0.18;
    const nowCtx = this.ctx.currentTime;
    const songElapsed = this.playbackOffsetSec + (nowCtx - this.playbackStartCtxTime);
    const horizonSongSec = songElapsed + lookaheadSec;

    // Schedule guitar notes
    while (
      this.nextEventIdx < this.timeline.events.length &&
      this.timeline.events[this.nextEventIdx].startSec <= horizonSongSec
    ) {
      const ev = this.timeline.events[this.nextEventIdx];
      const when = this.playbackStartCtxTime + (ev.startSec - this.playbackOffsetSec);
      if (when >= nowCtx - 0.05) {
        this.triggerSingleNote(ev, Math.max(nowCtx, when), this.currentInstrument);
      }
      this.nextEventIdx++;
    }

    // Schedule metronome clicks
    if (this.metronomeEnabled) {
      while (
        this.nextMetroClickIdx < this.metroClicks.length &&
        this.metroClicks[this.nextMetroClickIdx].timeSec <= horizonSongSec
      ) {
        const click = this.metroClicks[this.nextMetroClickIdx];
        const when = this.playbackStartCtxTime + (click.timeSec - this.playbackOffsetSec);
        if (when >= nowCtx - 0.03) {
          this.triggerMetronomeClick(Math.max(nowCtx, when), click.accent);
        }
        this.nextMetroClickIdx++;
      }
    }

    // Check end of score
    if (songElapsed >= this.timeline.totalDurationSec + 0.12) {
      if (this.loopEnabled) {
        this.playbackOffsetSec = 0;
        this.playbackStartCtxTime = this.ctx.currentTime + 0.04;
        this.nextEventIdx = 0;
        this.nextMetroClickIdx = 0;
      } else {
        this.stopPlayback(true);
      }
    }
  }

  private runVisualLoop(): void {
    if (!this.isPlaying || !this.ctx || !this.timeline) return;

    const elapsed = Math.max(
      0,
      this.playbackOffsetSec + (this.ctx.currentTime - this.playbackStartCtxTime),
    );
    const clamped = Math.min(elapsed, this.timeline.totalDurationSec);

    let activeMeasureIndex = 0;
    let activeBeatProgress = 0;
    for (const span of this.timeline.measures) {
      if (clamped >= span.startSec && clamped <= span.endSec) {
        activeMeasureIndex = span.measureIndex;
        activeBeatProgress =
          span.durationSec > 0 ? (clamped - span.startSec) / span.durationSec : 0;
        break;
      }
      if (clamped > span.endSec) {
        activeMeasureIndex = span.measureIndex;
        activeBeatProgress = 1;
      }
    }

    this.onStateUpdate?.({
      isPlaying: true,
      currentTimeSec: clamped,
      totalDurationSec: this.timeline.totalDurationSec,
      activeMeasureIndex,
      activeBeatProgress,
    });

    this.rafId = requestAnimationFrame(() => this.runVisualLoop());
  }

  public stopPlayback(emitUpdate = true): void {
    this.isPlaying = false;
    if (this.schedulerTimer !== null) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    for (const src of this.activeBufferSources) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    this.activeBufferSources.clear();

    for (const sf of this.loadedSoundfonts.values()) {
      try {
        sf.stop();
      } catch {
        // ignore
      }
    }

    if (emitUpdate) {
      this.onStateUpdate?.({
        isPlaying: false,
        currentTimeSec: 0,
        totalDurationSec: this.timeline?.totalDurationSec ?? 0,
        activeMeasureIndex: 0,
        activeBeatProgress: 0,
      });
    }
  }
}

export const guitarEngine = new GuitarAudioEngine();
