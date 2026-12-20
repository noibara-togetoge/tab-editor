import type {
  Beat,
  CursorPosition,
  DurationValue,
  Measure,
  Note,
  Score,
  TimeSignature,
} from '../types/score';
import {
  createEmptyMeasure,
  getEffectiveTimeSignature,
  uid,
} from './musicTheory';

function cloneScore(score: Score): Score {
  return structuredClone(score);
}

function getOrInitVoiceBeats(score: Score, measureIndex: number, voiceIndex: 0 | 1): Beat[] {
  const measure = score.measures[measureIndex];
  if (!measure) return [];
  const voice = measure.voices[voiceIndex];
  if (voice.beats.length === 0) {
    const ts = getEffectiveTimeSignature(score.measures, measureIndex);
    const count = Math.max(1, ts.numerator);
    const defaultDur: DurationValue = ts.denominator === 8 ? 8 : 4;
    for (let i = 0; i < count; i++) {
      voice.beats.push({
        id: uid('b'),
        duration: defaultDur,
        isRest: true,
        notes: [],
      });
    }
  }
  return voice.beats;
}

export function ensureVoiceReady(score: Score, measureIndex: number, voiceIndex: 0 | 1): Score {
  const m = score.measures[measureIndex];
  if (!m || m.voices[voiceIndex].beats.length > 0) return score;
  const next = cloneScore(score);
  getOrInitVoiceBeats(next, measureIndex, voiceIndex);
  return next;
}

export function setFretAtCursor(
  score: Score,
  cursor: CursorPosition,
  fret: number,
): Score {
  const clampedFret = Math.max(0, Math.min(24, fret));
  const next = cloneScore(score);
  const beats = getOrInitVoiceBeats(next, cursor.measureIndex, cursor.voiceIndex);
  const beat = beats[cursor.beatIndex];
  if (!beat) return score;

  beat.isRest = false;
  const existingIdx = beat.notes.findIndex((n) => n.string === cursor.stringNumber);
  if (existingIdx >= 0) {
    beat.notes[existingIdx] = {
      ...beat.notes[existingIdx],
      fret: clampedFret,
      dead: false,
    };
  } else {
    beat.notes.push({
      string: cursor.stringNumber,
      fret: clampedFret,
    });
  }
  return next;
}

export function clearNoteAtCursor(score: Score, cursor: CursorPosition): Score {
  const next = cloneScore(score);
  const beat = next.measures[cursor.measureIndex]?.voices[cursor.voiceIndex]?.beats[cursor.beatIndex];
  if (!beat) return score;

  const hadNote = beat.notes.some((n) => n.string === cursor.stringNumber);
  if (hadNote) {
    beat.notes = beat.notes.filter((n) => n.string !== cursor.stringNumber);
    if (beat.notes.length === 0) {
      beat.isRest = true;
    }
  } else {
    // If string was already empty, clear entire beat to rest
    beat.notes = [];
    beat.isRest = true;
  }
  return next;
}

export function setBeatDuration(
  score: Score,
  cursor: CursorPosition,
  duration: DurationValue,
): Score {
  const next = cloneScore(score);
  const beats = getOrInitVoiceBeats(next, cursor.measureIndex, cursor.voiceIndex);
  const beat = beats[cursor.beatIndex];
  if (!beat) return score;
  beat.duration = duration;
  return next;
}

export function toggleBeatDotted(score: Score, cursor: CursorPosition): Score {
  const next = cloneScore(score);
  const beats = getOrInitVoiceBeats(next, cursor.measureIndex, cursor.voiceIndex);
  const beat = beats[cursor.beatIndex];
  if (!beat) return score;
  beat.dotted = !beat.dotted;
  return next;
}

export function toggleBeatRest(score: Score, cursor: CursorPosition): Score {
  const next = cloneScore(score);
  const beats = getOrInitVoiceBeats(next, cursor.measureIndex, cursor.voiceIndex);
  const beat = beats[cursor.beatIndex];
  if (!beat) return score;
  beat.notes = [];
  beat.isRest = true;
  return next;
}

export function toggleNoteTied(score: Score, cursor: CursorPosition): Score {
  const next = cloneScore(score);
  const beats = getOrInitVoiceBeats(next, cursor.measureIndex, cursor.voiceIndex);
  const beat = beats[cursor.beatIndex];
  if (!beat) return score;

  const existing = beat.notes.find((n) => n.string === cursor.stringNumber);
  if (existing) {
    existing.tied = !existing.tied;
    return next;
  }

  // Convenience: if current cell is empty, find the most recent note on this same string & voice and tie it!
  const prevFret = findPreviousFretOnString(next, cursor);
  if (prevFret !== null) {
    beat.isRest = false;
    beat.notes.push({
      string: cursor.stringNumber,
      fret: prevFret,
      tied: true,
    });
    return next;
  }
  return score;
}

function findPreviousFretOnString(score: Score, cursor: CursorPosition): number | null {
  for (let m = cursor.measureIndex; m >= 0; m--) {
    const beats = score.measures[m]?.voices[cursor.voiceIndex]?.beats ?? [];
    const startB = m === cursor.measureIndex ? cursor.beatIndex - 1 : beats.length - 1;
    for (let b = startB; b >= 0; b--) {
      const note = beats[b]?.notes.find((n) => n.string === cursor.stringNumber);
      if (note) return note.fret;
    }
  }
  return null;
}

export type NoteTechniqueKey = 'hammerOn' | 'slideUp' | 'slideDown' | 'bend' | 'dead' | 'harmonic' | 'vibrato' | 'ghost';

export function toggleNoteTechnique(
  score: Score,
  cursor: CursorPosition,
  tech: NoteTechniqueKey,
): Score {
  const next = cloneScore(score);
  const beats = getOrInitVoiceBeats(next, cursor.measureIndex, cursor.voiceIndex);
  const beat = beats[cursor.beatIndex];
  if (!beat) return score;

  let note = beat.notes.find((n) => n.string === cursor.stringNumber);
  if (!note) {
    if (tech === 'dead') {
      beat.isRest = false;
      note = { string: cursor.stringNumber, fret: 0, dead: true };
      beat.notes.push(note);
      return next;
    }
    return score;
  }

  switch (tech) {
    case 'hammerOn':
      note.hammerOn = !note.hammerOn;
      break;
    case 'slideUp':
      note.slide = note.slide === 'up' ? undefined : 'up';
      break;
    case 'slideDown':
      note.slide = note.slide === 'down' ? undefined : 'down';
      break;
    case 'bend':
      note.bend = note.bend ? undefined : 1;
      break;
    case 'dead':
      note.dead = !note.dead;
      break;
    case 'harmonic':
      note.harmonic = !note.harmonic;
      break;
    case 'vibrato':
      note.vibrato = !note.vibrato;
      break;
    case 'ghost':
      note.ghost = !note.ghost;
      break;
  }
  return next;
}

export function toggleBeatFlag(
  score: Score,
  cursor: CursorPosition,
  flag: 'palmMute' | 'letRing',
): Score {
  const next = cloneScore(score);
  const beats = getOrInitVoiceBeats(next, cursor.measureIndex, cursor.voiceIndex);
  const beat = beats[cursor.beatIndex];
  if (!beat) return score;
  beat[flag] = !beat[flag];
  return next;
}

export function setBeatChordName(
  score: Score,
  cursor: CursorPosition,
  chordName: string,
): Score {
  const next = cloneScore(score);
  const beats = getOrInitVoiceBeats(next, cursor.measureIndex, cursor.voiceIndex);
  const beat = beats[cursor.beatIndex];
  if (!beat) return score;
  const trimmed = chordName.trim();
  beat.chordName = trimmed.length > 0 ? trimmed : undefined;
  return next;
}

export function insertBeatAfter(
  score: Score,
  cursor: CursorPosition,
): { score: Score; nextCursor: CursorPosition } {
  const next = cloneScore(score);
  const beats = getOrInitVoiceBeats(next, cursor.measureIndex, cursor.voiceIndex);
  const refDur: DurationValue = beats[cursor.beatIndex]?.duration ?? 4;
  const newBeat: Beat = {
    id: uid('b'),
    duration: refDur,
    isRest: true,
    notes: [],
  };
  const insertIdx = Math.min(beats.length, cursor.beatIndex + 1);
  beats.splice(insertIdx, 0, newBeat);
  return {
    score: next,
    nextCursor: { ...cursor, beatIndex: insertIdx },
  };
}

export function deleteBeatAt(
  score: Score,
  cursor: CursorPosition,
): { score: Score; nextCursor: CursorPosition } {
  const next = cloneScore(score);
  const beats = next.measures[cursor.measureIndex]?.voices[cursor.voiceIndex]?.beats;
  if (!beats || beats.length <= 1) {
    // Keep at least 1 rest beat in voice 1; in voice 2 allow clearing completely
    if (cursor.voiceIndex === 1 && beats && beats.length === 1) {
      beats.splice(0, 1);
      return {
        score: next,
        nextCursor: { ...cursor, voiceIndex: 0, beatIndex: 0 },
      };
    }
    return { score: clearNoteAtCursor(score, cursor), nextCursor: cursor };
  }
  beats.splice(cursor.beatIndex, 1);
  return {
    score: next,
    nextCursor: {
      ...cursor,
      beatIndex: Math.max(0, Math.min(cursor.beatIndex, beats.length - 1)),
    },
  };
}

export function addMeasureAfter(
  score: Score,
  afterIndex: number,
): { score: Score; newMeasureIndex: number } {
  const next = cloneScore(score);
  const newM = createEmptyMeasure();
  const idx = Math.max(0, Math.min(next.measures.length, afterIndex + 1));
  next.measures.splice(idx, 0, newM);
  return { score: next, newMeasureIndex: idx };
}

export function duplicateMeasureAt(
  score: Score,
  index: number,
): { score: Score; newMeasureIndex: number } {
  const next = cloneScore(score);
  const src = next.measures[index];
  if (!src) return { score, newMeasureIndex: index };
  const copy: Measure = structuredClone(src);
  copy.id = uid('m');
  copy.section = undefined;
  copy.doubleBarStart = false;
  for (const v of copy.voices) {
    for (const bt of v.beats) {
      bt.id = uid('b');
    }
  }
  const insertIdx = index + 1;
  next.measures.splice(insertIdx, 0, copy);
  return { score: next, newMeasureIndex: insertIdx };
}

export function deleteMeasureAt(
  score: Score,
  index: number,
): { score: Score; nextMeasureIndex: number } {
  if (score.measures.length <= 1) return { score, nextMeasureIndex: 0 };
  const next = cloneScore(score);
  // If deleting measure 0, preserve its time signature onto the new measure 0
  if (index === 0 && !next.measures[1].timeSignature && next.measures[0].timeSignature) {
    next.measures[1].timeSignature = next.measures[0].timeSignature;
  }
  next.measures.splice(index, 1);
  return {
    score: next,
    nextMeasureIndex: Math.max(0, Math.min(index, next.measures.length - 1)),
  };
}

export function updateMeasureMeta(
  score: Score,
  index: number,
  patch: Partial<Pick<Measure, 'section' | 'doubleBarStart' | 'timeSignature' | 'tempo'>>,
): Score {
  const next = cloneScore(score);
  const m = next.measures[index];
  if (!m) return score;
  if ('section' in patch) m.section = patch.section?.trim() || undefined;
  if ('doubleBarStart' in patch) m.doubleBarStart = patch.doubleBarStart;
  if ('timeSignature' in patch) m.timeSignature = patch.timeSignature;
  if ('tempo' in patch) m.tempo = patch.tempo;
  return next;
}

export function setScoreTimeSignature(score: Score, measureIndex: number, ts: TimeSignature): Score {
  return updateMeasureMeta(score, measureIndex, { timeSignature: ts });
}

export function getSelectedNote(score: Score, cursor: CursorPosition): Note | undefined {
  return score.measures[cursor.measureIndex]?.voices[cursor.voiceIndex]?.beats[cursor.beatIndex]?.notes.find(
    (n) => n.string === cursor.stringNumber,
  );
}

export function getSelectedBeat(score: Score, cursor: CursorPosition): Beat | undefined {
  return score.measures[cursor.measureIndex]?.voices[cursor.voiceIndex]?.beats[cursor.beatIndex];
}
