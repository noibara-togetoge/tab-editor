export type DurationValue = 1 | 2 | 4 | 8 | 16 | 32;

export type InstrumentId =
  | 'acoustic_steel'
  | 'acoustic_nylon'
  | 'electric_clean'
  | 'electric_jazz'
  | 'electric_crunch'
  | 'electric_distortion'
  | 'electric_bass';

export interface TimeSignature {
  numerator: number;
  denominator: number;
}

export interface Note {
  /** 1 = highest string (e.g. high E), 6 = lowest string (e.g. low E) */
  string: number;
  /** Fret number 0..24 */
  fret: number;
  /** Tied FROM the previous sounding note on the same string (sustains, draws tie & parenthesized fret) */
  tied?: boolean;
  /** Dead/muted note rendered as X */
  dead?: boolean;
  /** Ghost note rendered in parentheses */
  ghost?: boolean;
  /** Hammer-on / Pull-off slur toward the next note on the same string */
  hammerOn?: boolean;
  /** Slide toward the next note */
  slide?: 'up' | 'down';
  /** Pitch bend in semitones (0.5 = half, 1 = full) */
  bend?: number;
  /** Natural/artificial harmonic */
  harmonic?: boolean;
  /** Vibrato wave */
  vibrato?: boolean;
  /** Velocity 0.1..1.0 */
  velocity?: number;
}

export interface Beat {
  id: string;
  duration: DurationValue;
  dotted?: boolean;
  isRest?: boolean;
  notes: Note[];
  chordName?: string;
  palmMute?: boolean;
  letRing?: boolean;
  brush?: 'down' | 'up';
}

export interface Voice {
  beats: Beat[];
}

export interface Measure {
  id: string;
  section?: string;
  timeSignature?: TimeSignature;
  tempo?: number;
  doubleBarStart?: boolean;
  repeatStart?: boolean;
  repeatEnd?: boolean;
  /** Index 0 = Voice 1 (stems up / melody), Index 1 = Voice 2 (stems down / bass) */
  voices: [Voice, Voice];
}

export interface Score {
  id: string;
  title: string;
  artist: string;
  tempo: number;
  capo: number;
  /** MIDI note numbers for open strings, index 0 = string 1 (high E), index 5 = string 6 (low E) */
  tuning: number[];
  tuningName: string;
  instrument: InstrumentId;
  /** Number of sharps (>0) or flats (<0), -7..+7 */
  keySignature: number;
  measures: Measure[];
  createdAt: number;
  updatedAt: number;
}

export interface CursorPosition {
  measureIndex: number;
  voiceIndex: 0 | 1;
  beatIndex: number;
  stringNumber: number; // 1..6
}

export interface TuningPreset {
  name: string;
  label: string;
  strings: number[]; // string 1 to 6 MIDI
}

export interface InstrumentPreset {
  id: InstrumentId;
  name: string;
  shortName: string;
  soundfontName: string;
  midiProgram: number;
  category: 'acoustic' | 'electric' | 'bass';
  description: string;
}
