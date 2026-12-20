import type { Beat, DurationValue, Measure, Note, Score } from '../types/score';
import { TUNING_PRESETS, uid } from '../utils/musicTheory';

function b(
  duration: DurationValue,
  notes: Note[],
  opts: Partial<Omit<Beat, 'id' | 'duration' | 'notes'>> = {},
): Beat {
  return {
    id: uid('b'),
    duration,
    notes,
    isRest: notes.length === 0 ? true : opts.isRest,
    ...opts,
  };
}

function n(string: number, fret: number, opts: Partial<Omit<Note, 'string' | 'fret'>> = {}): Note {
  return { string, fret, ...opts };
}

/**
 * Original Acoustic Fingerstyle Guitar Demo ("Morning Breeze Acoustic")
 * Key of G (Capo 2 -> sounding Key of A), 8 bars of warm fingerstyle guitar
 * showcasing dual-voice polyphony, chord symbols, cross-barline ties, hammer-ons, and 12th-fret harmonics.
 */
export function createAcousticFingerstyleDemoScore(): Score {
  const now = Date.now();
  const measures: Measure[] = [
    // M1: Intro — Gadd9
    {
      id: uid('m'),
      section: 'Intro',
      timeSignature: { numerator: 4, denominator: 4 },
      voices: [
        {
          beats: [
            b(8, [n(3, 0), n(2, 3)], { chordName: 'Gadd9', letRing: true }),
            b(8, [n(1, 0)]),
            b(8, [n(2, 3)]),
            b(8, [n(1, 2)]),
            b(4, [n(1, 3)]),
            b(8, [n(1, 2)]),
            b(8, [n(1, 0)]),
          ],
        },
        {
          beats: [
            b(4, [n(6, 3)], { dotted: true }),
            b(8, [n(4, 0)]),
            b(2, [n(6, 3)]),
          ],
        },
      ],
    },
    // M2: D/F#
    {
      id: uid('m'),
      voices: [
        {
          beats: [
            b(8, [n(3, 2)], { chordName: 'D/F#', letRing: true }),
            b(8, [n(2, 3)]),
            b(8, [n(1, 2)]),
            b(8, [n(2, 3)]),
            b(4, [n(1, 0)]),
            b(4, [n(2, 3)]),
          ],
        },
        {
          beats: [
            b(4, [n(6, 2)], { dotted: true }),
            b(8, [n(4, 0)]),
            b(2, [n(6, 2)]),
          ],
        },
      ],
    },
    // M3: Em7 (cross-barline tie from M2 + hammer-on)
    {
      id: uid('m'),
      voices: [
        {
          beats: [
            b(8, [n(2, 3, { tied: true }), n(3, 0)], { chordName: 'Em7', letRing: true }),
            b(8, [n(1, 0)]),
            b(8, [n(1, 2, { hammerOn: true })]),
            b(8, [n(1, 3)]),
            b(4, [n(1, 2)]),
            b(8, [n(1, 0)]),
            b(8, [n(2, 3)]),
          ],
        },
        {
          beats: [
            b(4, [n(6, 0)], { dotted: true }),
            b(8, [n(4, 2)]),
            b(2, [n(6, 0)]),
          ],
        },
      ],
    },
    // M4: Cadd9 -> Dsus4
    {
      id: uid('m'),
      voices: [
        {
          beats: [
            b(8, [n(3, 0), n(2, 3)], { chordName: 'Cadd9', letRing: true }),
            b(8, [n(1, 0)]),
            b(4, [n(1, 3)]),
            b(8, [n(3, 2), n(2, 3)], { chordName: 'Dsus4', letRing: true }),
            b(8, [n(1, 3)]),
            b(4, [n(1, 2)]),
          ],
        },
        {
          beats: [
            b(2, [n(5, 3)]),
            b(2, [n(4, 0)]),
          ],
        },
      ],
    },
    // M5: Section A — Gmaj7 -> Bm7
    {
      id: uid('m'),
      section: 'A',
      doubleBarStart: true,
      voices: [
        {
          beats: [
            b(8, [n(2, 0), n(1, 2)], { chordName: 'Gmaj7', letRing: true }),
            b(8, [n(1, 3)]),
            b(4, [n(1, 5)]),
            b(8, [n(2, 3), n(1, 3)], { chordName: 'Bm7', letRing: true }),
            b(8, [n(1, 2)]),
            b(4, [n(1, 0)]),
          ],
        },
        {
          beats: [
            b(2, [n(6, 3)]),
            b(2, [n(5, 2)]),
          ],
        },
      ],
    },
    // M6: Cadd9 -> G/B
    {
      id: uid('m'),
      voices: [
        {
          beats: [
            b(8, [n(1, 0, { tied: true }), n(2, 3)], { chordName: 'Cadd9', letRing: true }),
            b(8, [n(3, 0)]),
            b(8, [n(2, 1, { hammerOn: true })]),
            b(8, [n(2, 3)]),
            b(4, [n(3, 0), n(1, 0)], { chordName: 'G/B' }),
            b(8, [n(2, 3)]),
            b(8, [n(3, 2)]),
          ],
        },
        {
          beats: [
            b(2, [n(5, 3)]),
            b(2, [n(5, 2)]),
          ],
        },
      ],
    },
    // M7: Am7 -> D7sus4
    {
      id: uid('m'),
      voices: [
        {
          beats: [
            b(8, [n(3, 0), n(2, 1)], { chordName: 'Am7', letRing: true }),
            b(8, [n(1, 0)]),
            b(8, [n(1, 3)]),
            b(8, [n(1, 2)]),
            b(8, [n(2, 3), n(1, 0)], { chordName: 'D7sus4', letRing: true }),
            b(8, [n(2, 1)]),
            b(4, [n(3, 2), n(2, 3)]),
          ],
        },
        {
          beats: [
            b(2, [n(5, 0)]),
            b(2, [n(4, 0)]),
          ],
        },
      ],
    },
    // M8: Gadd9 warm arpeggio + 12th-fret natural harmonics finale
    {
      id: uid('m'),
      voices: [
        {
          beats: [
            b(8, [n(4, 0)], { chordName: 'Gadd9', letRing: true }),
            b(8, [n(3, 2)], { letRing: true }),
            b(8, [n(2, 3)], { letRing: true }),
            b(8, [n(1, 2)], { letRing: true }),
            b(
              2,
              [
                n(3, 12, { harmonic: true }),
                n(2, 12, { harmonic: true }),
                n(1, 12, { harmonic: true }),
              ],
              { letRing: true },
            ),
          ],
        },
        {
          beats: [b(1, [n(6, 3)], { letRing: true })],
        },
      ],
    },
  ];

  return {
    id: 'demo_acoustic_breeze',
    title: 'Morning Breeze Acoustic',
    artist: 'FretCraft Acoustic Sample',
    tempo: 100,
    capo: 2,
    tuning: [...TUNING_PRESETS[0].strings],
    tuningName: TUNING_PRESETS[0].name,
    instrument: 'acoustic_steel',
    keySignature: 1, // G major (1#)
    measures,
    createdAt: now - 3600_000,
    updatedAt: now - 60_000,
  };
}

/**
 * Clean Electric Guitar Arpeggio Demo
 */
export function createElectricCleanDemoScore(): Score {
  const now = Date.now();
  const measures: Measure[] = [
    {
      id: uid('m'),
      section: 'Intro (Clean Arpeggio)',
      timeSignature: { numerator: 4, denominator: 4 },
      voices: [
        {
          beats: [
            b(8, [n(6, 0)], { letRing: true, chordName: 'Em9' }),
            b(8, [n(5, 2)], { letRing: true }),
            b(8, [n(4, 4)], { letRing: true }),
            b(8, [n(3, 0)], { letRing: true }),
            b(8, [n(2, 0)], { letRing: true }),
            b(8, [n(1, 2)], { letRing: true }),
            b(8, [n(2, 0)], { letRing: true }),
            b(8, [n(3, 0)], { letRing: true }),
          ],
        },
        { beats: [] },
      ],
    },
    {
      id: uid('m'),
      voices: [
        {
          beats: [
            b(8, [n(5, 3)], { letRing: true, chordName: 'Cmaj7' }),
            b(8, [n(4, 2)], { letRing: true }),
            b(8, [n(3, 0)], { letRing: true }),
            b(8, [n(2, 0)], { letRing: true }),
            b(8, [n(1, 0)], { letRing: true }),
            b(8, [n(2, 3)], { letRing: true }),
            b(8, [n(2, 0)], { letRing: true }),
            b(8, [n(3, 0)], { letRing: true }),
          ],
        },
        { beats: [] },
      ],
    },
    {
      id: uid('m'),
      voices: [
        {
          beats: [
            b(8, [n(6, 3)], { letRing: true, chordName: 'Gmaj7' }),
            b(8, [n(5, 2)], { letRing: true }),
            b(8, [n(4, 0)], { letRing: true }),
            b(8, [n(3, 0)], { letRing: true }),
            b(8, [n(2, 3)], { letRing: true }),
            b(8, [n(1, 2, { hammerOn: true })], { letRing: true }),
            b(8, [n(1, 3)], { letRing: true }),
            b(8, [n(2, 3)], { letRing: true }),
          ],
        },
        { beats: [] },
      ],
    },
    {
      id: uid('m'),
      voices: [
        {
          beats: [
            b(8, [n(4, 0)], { letRing: true, chordName: 'Dadd9' }),
            b(8, [n(3, 2)], { letRing: true }),
            b(8, [n(2, 3)], { letRing: true }),
            b(8, [n(1, 0)], { letRing: true }),
            b(2, [n(1, 2), n(2, 3), n(3, 2), n(4, 0)], { letRing: true }),
          ],
        },
        { beats: [] },
      ],
    },
  ];

  return {
    id: 'demo_electric_clean',
    title: 'Midnight Glass Arpeggio',
    artist: 'FretCraft Electric Demo',
    tempo: 94,
    capo: 0,
    tuning: [...TUNING_PRESETS[0].strings],
    tuningName: TUNING_PRESETS[0].name,
    instrument: 'electric_clean',
    keySignature: 1, // G major / E minor
    measures,
    createdAt: now - 7200_000,
    updatedAt: now - 300_000,
  };
}

/**
 * Overdrive Electric Rock Riff Demo
 */
export function createRockRiffDemoScore(): Score {
  const now = Date.now();
  const measures: Measure[] = [
    {
      id: uid('m'),
      section: 'Main Riff',
      timeSignature: { numerator: 4, denominator: 4 },
      voices: [
        {
          beats: [
            b(8, [n(6, 0), n(5, 2)], { chordName: 'E5' }),
            b(8, [n(6, 0)], { palmMute: true }),
            b(8, [n(6, 3, { hammerOn: true })]),
            b(8, [n(6, 5)]),
            b(8, [n(5, 5), n(4, 7)], { chordName: 'D5' }),
            b(8, [n(6, 0)], { palmMute: true }),
            b(8, [n(5, 7), n(4, 9)], { chordName: 'E5' }),
            b(8, [n(6, 0)], { palmMute: true }),
          ],
        },
        { beats: [] },
      ],
    },
    {
      id: uid('m'),
      voices: [
        {
          beats: [
            b(8, [n(5, 3), n(4, 5)], { chordName: 'C5' }),
            b(8, [n(6, 0)], { palmMute: true }),
            b(8, [n(5, 5), n(4, 7)], { chordName: 'D5' }),
            b(8, [n(6, 0)], { palmMute: true }),
            b(8, [n(3, 7, { slide: 'up' })]),
            b(8, [n(3, 9)]),
            b(4, [n(2, 8, { vibrato: true })]),
          ],
        },
        { beats: [] },
      ],
    },
    {
      id: uid('m'),
      voices: [
        {
          beats: [
            b(8, [n(6, 0), n(5, 2)], { chordName: 'E5' }),
            b(8, [n(6, 0)], { palmMute: true }),
            b(8, [n(6, 3)]),
            b(8, [n(6, 5)]),
            b(8, [n(5, 7), n(4, 9)]),
            b(8, [n(5, 5), n(4, 7)]),
            b(4, [n(5, 3), n(4, 5)]),
          ],
        },
        { beats: [] },
      ],
    },
    {
      id: uid('m'),
      voices: [
        {
          beats: [
            b(8, [n(4, 5, { hammerOn: true })]),
            b(8, [n(4, 7)]),
            b(8, [n(3, 5, { hammerOn: true })]),
            b(8, [n(3, 7)]),
            b(2, [n(6, 0), n(5, 2), n(4, 2)], { chordName: 'E5' }),
          ],
        },
        { beats: [] },
      ],
    },
  ];

  return {
    id: 'demo_rock_riff',
    title: 'Neon Overdrive Riff',
    artist: 'FretCraft Rock Demo',
    tempo: 118,
    capo: 0,
    tuning: [...TUNING_PRESETS[0].strings],
    tuningName: TUNING_PRESETS[0].name,
    instrument: 'electric_crunch',
    keySignature: 1,
    measures,
    createdAt: now - 10800_000,
    updatedAt: now - 600_000,
  };
}

export function getInitialDemoScores(): Score[] {
  return [
    createAcousticFingerstyleDemoScore(),
    createElectricCleanDemoScore(),
    createRockRiffDemoScore(),
  ];
}
