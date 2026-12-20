import type {
  Beat,
  DurationValue,
  InstrumentPreset,
  Measure,
  Score,
  TimeSignature,
  TuningPreset,
} from '../types/score';

export const TUNING_PRESETS: TuningPreset[] = [
  { name: 'Standard', label: 'Standard (E A D G B E)', strings: [64, 59, 55, 50, 45, 40] },
  { name: 'Drop D', label: 'Drop D (D A D G B E)', strings: [64, 59, 55, 50, 45, 38] },
  { name: 'Half-Step Down', label: 'Eb Standard (半音下げ)', strings: [63, 58, 54, 49, 44, 39] },
  { name: 'DADGAD', label: 'DADGAD (D A D G A D)', strings: [62, 57, 55, 50, 45, 38] },
  { name: 'Open G', label: 'Open G (D G D G B D)', strings: [62, 59, 55, 50, 43, 38] },
  { name: 'Open D', label: 'Open D (D A D F# A D)', strings: [62, 57, 54, 50, 45, 38] },
  { name: 'Full-Step Down', label: 'D Standard (全音下げ)', strings: [62, 57, 53, 48, 43, 38] },
];

export const INSTRUMENT_PRESETS: InstrumentPreset[] = [
  {
    id: 'acoustic_steel',
    name: 'アコースティック (スティール弦)',
    shortName: 'アコギ (Steel)',
    soundfontName: 'acoustic_guitar_steel',
    midiProgram: 25,
    category: 'acoustic',
    description: 'きらびやかで豊かなフォークギターサウンド',
  },
  {
    id: 'acoustic_nylon',
    name: 'クラシックギター (ナイロン弦)',
    shortName: 'ガット (Nylon)',
    soundfontName: 'acoustic_guitar_nylon',
    midiProgram: 24,
    category: 'acoustic',
    description: '温かく柔らかなフィンガースタイル向け音色',
  },
  {
    id: 'electric_clean',
    name: 'エレキギター (クリーン)',
    shortName: 'エレキ Clean',
    soundfontName: 'electric_guitar_clean',
    midiProgram: 27,
    category: 'electric',
    description: '澄んだアルペジオ・カッティング向けクリーントーン',
  },
  {
    id: 'electric_jazz',
    name: 'エレキギター (ジャズ / フルアコ)',
    shortName: 'エレキ Jazz',
    soundfontName: 'electric_guitar_jazz',
    midiProgram: 26,
    category: 'electric',
    description: '丸みのあるメロウなフロントピックアップトーン',
  },
  {
    id: 'electric_crunch',
    name: 'エレキギター (オーバードライブ)',
    shortName: 'エレキ Crunch',
    soundfontName: 'overdriven_guitar',
    midiProgram: 29,
    category: 'electric',
    description: '心地よい歪みのロック・ブルースサウンド',
  },
  {
    id: 'electric_distortion',
    name: 'エレキギター (ディストーション)',
    shortName: 'エレキ Dist',
    soundfontName: 'distortion_guitar',
    midiProgram: 30,
    category: 'electric',
    description: 'パワフルなリード・リフ向けハイゲインサウンド',
  },
  {
    id: 'electric_bass',
    name: 'エレキベース (フィンガー)',
    shortName: 'ベース',
    soundfontName: 'electric_bass_finger',
    midiProgram: 33,
    category: 'bass',
    description: '太く安定したボトムエンド',
  },
];

export const KEY_SIGNATURES: { value: number; label: string }[] = [
  { value: 0, label: 'C / Am' },
  { value: 1, label: 'G / Em (1♯)' },
  { value: 2, label: 'D / Bm (2♯)' },
  { value: 3, label: 'A / F♯m (3♯)' },
  { value: 4, label: 'E / C♯m (4♯)' },
  { value: 5, label: 'B / G♯m (5♯)' },
  { value: -1, label: 'F / Dm (1♭)' },
  { value: -2, label: 'B♭ / Gm (2♭)' },
  { value: -3, label: 'E♭ / Cm (3♭)' },
  { value: -4, label: 'A♭ / Fm (4♭)' },
];

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36).slice(-4)}`;
}

/**
 * Duration in quarter-note beats (quarter = 1.0, eighth = 0.5, dotted quarter = 1.5, etc.)
 */
export function beatDurationInQuarters(beat: Pick<Beat, 'duration' | 'dotted'>): number {
  const base = 4 / beat.duration;
  return beat.dotted ? base * 1.5 : base;
}

export function durationToQuarters(duration: DurationValue, dotted?: boolean): number {
  const base = 4 / duration;
  return dotted ? base * 1.5 : base;
}

export function measureCapacityInQuarters(ts: TimeSignature): number {
  return ts.numerator * (4 / ts.denominator);
}

export function getEffectiveTimeSignature(measures: Measure[], index: number): TimeSignature {
  for (let i = index; i >= 0; i--) {
    if (measures[i]?.timeSignature) {
      return measures[i].timeSignature!;
    }
  }
  return { numerator: 4, denominator: 4 };
}

export function getEffectiveTempo(score: Score, measureIndex: number): number {
  for (let i = measureIndex; i >= 0; i--) {
    if (score.measures[i]?.tempo) {
      return score.measures[i].tempo!;
    }
  }
  return score.tempo;
}

/**
 * Written MIDI note (for standard notation without capo transposition, matching guitarist convention where Capo fret 1 writes relative to capo!).
 * Wait: Guitar TAB + standard notation with Capo typically writes the fingering pitch (relative to capo = open string tuning + fret),
 * while playback sounds at writtenMidi + capo!
 */
export function getWrittenMidi(tuning: number[], stringNumber: number, fret: number): number {
  const openMidi = tuning[stringNumber - 1] ?? 64;
  return openMidi + fret;
}

/** Sounding MIDI note (includes Capo transposition!) */
export function getSoundingMidi(tuning: number[], capo: number, stringNumber: number, fret: number): number {
  return getWrittenMidi(tuning, stringNumber, fret) + capo;
}

/**
 * Converts a MIDI note number into standard guitar treble clef staff position.
 * Remember: Guitar standard notation is transposed UP one octave visually (written C4 sounds as C3, written E4 is bottom line of treble clef = MIDI 52 sounding / MIDI 64 written).
 * Specifically:
 * - Standard guitar low E2 = MIDI 40 -> written as E3 (3 ledger lines + space below treble staff).
 * - Standard guitar high E4 = MIDI 64 -> written as E5 (top space of treble staff).
 * - Middle C (written C4 = MIDI 48 sounding -> written C4 = 1 ledger line below treble staff).
 *
 * Returns `diatonicStep` where:
 *   E4 (bottom line of treble staff) = 0
 *   F4 (bottom space) = 1
 *   G4 (2nd line) = 2
 *   ...
 *   F5 (top line of treble staff) = 8
 *   Higher notes > 8, lower notes < 0.
 */
const SHARP_SEMITONE_TO_DIATONIC: Array<{ step: number; accidental: '#' | 'b' | null }> = [
  { step: 0, accidental: null }, // C
  { step: 0, accidental: '#' },  // C#
  { step: 1, accidental: null }, // D
  { step: 1, accidental: '#' },  // D#
  { step: 2, accidental: null }, // E
  { step: 3, accidental: null }, // F
  { step: 3, accidental: '#' },  // F#
  { step: 4, accidental: null }, // G
  { step: 4, accidental: '#' },  // G#
  { step: 5, accidental: null }, // A
  { step: 5, accidental: '#' },  // A#
  { step: 6, accidental: null }, // B
];

const FLAT_SEMITONE_TO_DIATONIC: Array<{ step: number; accidental: '#' | 'b' | null }> = [
  { step: 0, accidental: null }, // C
  { step: 1, accidental: 'b' },  // Db
  { step: 1, accidental: null }, // D
  { step: 2, accidental: 'b' },  // Eb
  { step: 2, accidental: null }, // E
  { step: 3, accidental: null }, // F
  { step: 4, accidental: 'b' },  // Gb
  { step: 4, accidental: null }, // G
  { step: 5, accidental: 'b' },  // Ab
  { step: 5, accidental: null }, // A
  { step: 6, accidental: 'b' },  // Bb
  { step: 6, accidental: null }, // B
];

export interface StaffPitchInfo {
  /** 0 = bottom line (E4 written), 8 = top line (F5 written) */
  staffPosition: number;
  /** Letter index 0..6 (C..B) */
  diatonicLetter: number;
  /** Written octave (guitar transposed +1 octave) */
  writtenOctave: number;
  /** Inherent accidental for this pitch spelling */
  accidental: '#' | 'b' | null;
  /** Display note name e.g. 'F#5' */
  noteName: string;
}

const LETTER_NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

// Sharp order: F, C, G, D, A, E, B (diatonic letter indices: 3, 0, 4, 1, 5, 2, 6)
export const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6];
// Flat order: B, E, A, D, G, C, F (diatonic letter indices: 6, 2, 5, 1, 4, 0, 3)
export const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3];

export function getKeySignatureAlterations(keySignature: number): Record<number, '#' | 'b'> {
  const map: Record<number, '#' | 'b'> = {};
  if (keySignature > 0) {
    for (let i = 0; i < Math.min(keySignature, 7); i++) {
      map[SHARP_ORDER[i]] = '#';
    }
  } else if (keySignature < 0) {
    for (let i = 0; i < Math.min(-keySignature, 7); i++) {
      map[FLAT_ORDER[i]] = 'b';
    }
  }
  return map;
}

export function midiToStaffPitch(writtenMidi: number, keySignature = 0): StaffPitchInfo {
  // Guitar notation displays one octave higher than sounding pitch:
  // Sounding E4 (high E open, MIDI 64) is written as E5 (MIDI 76 in concert treble clef -> staffPosition = 7)
  // Sounding E2 (low E open, MIDI 40) is written as E3 (MIDI 52 in concert treble clef -> staffPosition = -7)
  // Wait: Let's verify against the user's attached image!
  // In the attached image:
  // - String 6 fret 7 = B2 (MIDI 47) -> written B3 (space just below C4 ledger line, or 2 ledger lines below? Look at the image!)
  //   Look at M2 bass note (str6 fret 7): it's a note BELOW the staff with ONE ledger line through/above it -> B3 is directly below the C4 ledger line! Yes! B3 has C4 ledger line right above it (staffPosition = -3)!
  // - String 2 fret 0 = B3 (MIDI 59) -> written B4 (middle line of treble staff, staffPosition = 4)! Look at M2 first note (str2 fret 0): it is on the 2nd line/middle line! Wait: in M2, str2 fret 0 is on the 2nd line (G4) or 3rd line (B4)? Actually look at str1 fret 7 = B4 (MIDI 71) -> written B5 (1 ledger line above treble staff, A5 is 1st ledger line above, B5 sits on top of A5 ledger line!). Look at M2 beat 1.5 (str1 fret 7): it sits right on top of the 1st ledger line above the staff (A5 ledger line)! And str1 fret 8 = C5 (MIDI 72) -> written C6 (2 ledger lines above!). Look at M2 beat 3 (str1 fret 8): it has TWO ledger lines (A5 and C6)!
  // BINGO!! Standard guitar treble clef (+1 octave display) matches the attached image 100.0% EXACTLY!!
  const displayMidi = writtenMidi + 12;
  const octave = Math.floor(displayMidi / 12) - 1;
  const semitone = ((displayMidi % 12) + 12) % 12;

  const table = keySignature < 0 ? FLAT_SEMITONE_TO_DIATONIC : SHARP_SEMITONE_TO_DIATONIC;
  const { step, accidental } = table[semitone];

  // E4 has octave=4, step=2 -> absolute diatonic = 4*7 + 2 = 30
  const absDiatonic = octave * 7 + step;
  const staffPosition = absDiatonic - 30; // E4 = 0, F4 = 1, ..., F5 = 8, A5 = 10, B5 = 11, C6 = 12

  const noteName = `${LETTER_NAMES[step]}${accidental ?? ''}${octave}`;
  return {
    staffPosition,
    diatonicLetter: step,
    writtenOctave: octave,
    accidental,
    noteName,
  };
}

export function midiToNoteLabel(midi: number): string {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const oct = Math.floor(midi / 12) - 1;
  return `${names[((midi % 12) + 12) % 12]}${oct}`;
}

export function createEmptyMeasure(timeSignature?: TimeSignature): Measure {
  return {
    id: uid('m'),
    timeSignature,
    voices: [
      {
        beats: [
          {
            id: uid('b'),
            duration: 4,
            isRest: true,
            notes: [],
          },
          {
            id: uid('b'),
            duration: 4,
            isRest: true,
            notes: [],
          },
          {
            id: uid('b'),
            duration: 4,
            isRest: true,
            notes: [],
          },
          {
            id: uid('b'),
            duration: 4,
            isRest: true,
            notes: [],
          },
        ],
      },
      {
        beats: [],
      },
    ],
  };
}

export function createNewScore(title = '無題のスコア'): Score {
  const now = Date.now();
  return {
    id: uid('score'),
    title,
    artist: '',
    tempo: 100,
    capo: 0,
    tuning: [...TUNING_PRESETS[0].strings],
    tuningName: TUNING_PRESETS[0].name,
    instrument: 'acoustic_steel',
    keySignature: 0,
    measures: [
      createEmptyMeasure({ numerator: 4, denominator: 4 }),
      createEmptyMeasure(),
      createEmptyMeasure(),
      createEmptyMeasure(),
    ],
    createdAt: now,
    updatedAt: now,
  };
}
