import type { Score } from '../types/score';
import {
  beatDurationInQuarters,
  getEffectiveTempo,
  getEffectiveTimeSignature,
  getSoundingMidi,
  measureCapacityInQuarters,
} from '../utils/musicTheory';

export interface PlaybackNoteEvent {
  id: string;
  measureIndex: number;
  voiceIndex: 0 | 1;
  beatIndex: number;
  stringNumber: number;
  fret: number;
  midi: number;
  startSec: number;
  durationSec: number;
  velocity: number;
  palmMute?: boolean;
  dead?: boolean;
  letRing?: boolean;
  harmonic?: boolean;
  hammerOn?: boolean;
  bend?: number;
  slide?: 'up' | 'down';
}

export interface MeasureTimeSpan {
  measureIndex: number;
  startSec: number;
  endSec: number;
  durationSec: number;
  quarters: number;
  tempo: number;
  timeSignature: { numerator: number; denominator: number };
}

export interface CompiledTimeline {
  events: PlaybackNoteEvent[];
  measures: MeasureTimeSpan[];
  totalDurationSec: number;
}

/**
 * Compiles a Score into exact real-time PlaybackNoteEvents, properly handling:
 * - Multi-voice (Voice 1 + Voice 2) alignment
 * - Tied notes across beats and across barlines (merging durations into the originating note)
 * - Capo transposition
 * - Micro-arpeggiation for simultaneous chord notes
 */
export function compileScoreTimeline(score: Score): CompiledTimeline {
  const measureSpans: MeasureTimeSpan[] = [];
  const rawEvents: PlaybackNoteEvent[] = [];
  // Track last active event per (voiceIndex, stringNumber) to extend on ties
  const lastEventByString = new Map<string, PlaybackNoteEvent>();

  let currentSec = 0;

  for (let mIdx = 0; mIdx < score.measures.length; mIdx++) {
    const measure = score.measures[mIdx];
    const ts = getEffectiveTimeSignature(score.measures, mIdx);
    const tempo = getEffectiveTempo(score, mIdx);
    const secPerQuarter = 60 / tempo;

    // Determine measure duration in quarters (at least time signature capacity or longest voice)
    let voiceMaxQuarters = measureCapacityInQuarters(ts);
    for (let vIdx = 0; vIdx < 2; vIdx++) {
      const v = measure.voices[vIdx];
      if (!v || v.beats.length === 0) continue;
      const sum = v.beats.reduce((acc, b) => acc + beatDurationInQuarters(b), 0);
      if (sum > voiceMaxQuarters) voiceMaxQuarters = sum;
    }

    const measureDurationSec = voiceMaxQuarters * secPerQuarter;
    const measureStartSec = currentSec;

    measureSpans.push({
      measureIndex: mIdx,
      startSec: measureStartSec,
      endSec: measureStartSec + measureDurationSec,
      durationSec: measureDurationSec,
      quarters: voiceMaxQuarters,
      tempo,
      timeSignature: ts,
    });

    for (let vIdx = 0; vIdx < 2; vIdx++) {
      const voice = measure.voices[vIdx as 0 | 1];
      if (!voice || voice.beats.length === 0) continue;

      let beatOffsetQuarters = 0;
      for (let bIdx = 0; bIdx < voice.beats.length; bIdx++) {
        const beat = voice.beats[bIdx];
        const beatQuarters = beatDurationInQuarters(beat);
        const beatStartSec = measureStartSec + beatOffsetQuarters * secPerQuarter;
        const beatDurationSec = beatQuarters * secPerQuarter;

        if (!beat.isRest && beat.notes.length > 0) {
          // Sort strings for realistic strum / pluck timing
          const sortedNotes = [...beat.notes].sort((a, b) =>
            beat.brush === 'up' ? a.string - b.string : b.string - a.string,
          );
          const strumGapSec =
            sortedNotes.length > 1 ? (beat.brush ? 0.018 : 0.008) : 0;

          sortedNotes.forEach((note, idx) => {
            const key = `${vIdx}_${note.string}`;
            const midi = getSoundingMidi(score.tuning, score.capo, note.string, note.fret);

            if (note.tied) {
              const prev = lastEventByString.get(key);
              if (prev && prev.midi === midi) {
                prev.durationSec += beatDurationSec;
                return;
              }
            }

            let vel = note.velocity ?? (vIdx === 1 ? 0.78 : 0.84);
            if (note.ghost) vel *= 0.55;
            if (note.dead) vel *= 0.6;
            if (beat.palmMute) vel *= 0.78;

            let dur = beatDurationSec;
            if (note.dead) {
              dur = Math.min(dur, 0.09);
            } else if (beat.palmMute) {
              dur = Math.min(dur * 0.48, 0.24);
            } else if (beat.letRing) {
              dur = Math.max(dur * 1.85, 1.4);
            } else {
              // Slight natural guitar sustain ring
              dur = dur * 1.12;
            }

            const ev: PlaybackNoteEvent = {
              id: `${mIdx}_${vIdx}_${bIdx}_${note.string}`,
              measureIndex: mIdx,
              voiceIndex: vIdx as 0 | 1,
              beatIndex: bIdx,
              stringNumber: note.string,
              fret: note.fret,
              midi: note.harmonic ? midi + 12 : midi,
              startSec: beatStartSec + idx * strumGapSec,
              durationSec: dur,
              velocity: Math.max(0.15, Math.min(1, vel)),
              palmMute: beat.palmMute,
              dead: note.dead,
              letRing: beat.letRing,
              harmonic: note.harmonic,
              hammerOn: note.hammerOn,
              bend: note.bend,
              slide: note.slide,
            };

            rawEvents.push(ev);
            lastEventByString.set(key, ev);
          });
        }

        beatOffsetQuarters += beatQuarters;
      }
    }

    currentSec += measureDurationSec;
  }

  rawEvents.sort((a, b) => a.startSec - b.startSec);

  return {
    events: rawEvents,
    measures: measureSpans,
    totalDurationSec: currentSec,
  };
}
