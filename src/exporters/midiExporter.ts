import type { Score } from '../types/score';
import { compileScoreTimeline } from '../audio/timeline';
import { INSTRUMENT_PRESETS } from '../utils/musicTheory';

function writeVarLen(value: number): number[] {
  let v = Math.max(0, Math.round(value));
  const bytes: number[] = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return bytes;
}

function uint32BE(n: number): number[] {
  return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
}

function uint16BE(n: number): number[] {
  return [(n >>> 8) & 0xff, n & 0xff];
}

function textToBytes(str: string): number[] {
  return Array.from(new TextEncoder().encode(str));
}

/**
 * Exports Score to a standard binary MIDI file (.mid, SMF Format 0, 480 TPQ).
 * Preserves tempo, instrument General MIDI program, capo transposition, and tied sustain durations.
 */
export function exportScoreToMidiBlob(score: Score): Blob {
  const tpq = 480;
  const timeline = compileScoreTimeline(score);
  const preset = INSTRUMENT_PRESETS.find((p) => p.id === score.instrument) ?? INSTRUMENT_PRESETS[0];

  interface RawMidiEvent {
    tick: number;
    order: number;
    bytes: number[];
  }

  const events: RawMidiEvent[] = [];

  // Track Name
  const titleBytes = textToBytes(score.title || 'FretCraft Score');
  events.push({
    tick: 0,
    order: 0,
    bytes: [0xff, 0x03, ...writeVarLen(titleBytes.length), ...titleBytes],
  });

  // Initial Tempo (microseconds per quarter note)
  const usPerQuarter = Math.round(60_000_000 / Math.max(20, score.tempo));
  events.push({
    tick: 0,
    order: 1,
    bytes: [
      0xff,
      0x51,
      0x03,
      (usPerQuarter >>> 16) & 0xff,
      (usPerQuarter >>> 8) & 0xff,
      usPerQuarter & 0xff,
    ],
  });

  // Program Change on channel 0
  events.push({
    tick: 0,
    order: 2,
    bytes: [0xc0, preset.midiProgram & 0x7f],
  });

  // Convert real-time seconds into MIDI ticks using base tempo (clean alignment)
  const secToTick = (sec: number) => Math.max(0, Math.round((sec * score.tempo * tpq) / 60));

  for (const ev of timeline.events) {
    const startTick = secToTick(ev.startSec);
    const endTick = Math.max(startTick + 15, secToTick(ev.startSec + ev.durationSec));
    const midiNote = Math.max(0, Math.min(127, ev.midi));
    const vel = Math.max(20, Math.min(127, Math.round(ev.velocity * 115)));

    events.push({
      tick: startTick,
      order: 10,
      bytes: [0x90, midiNote, vel],
    });
    events.push({
      tick: endTick,
      order: 5, // Note-off slightly before simultaneous note-on at same tick
      bytes: [0x80, midiNote, 0],
    });
  }

  events.sort((a, b) => a.tick - b.tick || a.order - b.order);

  const trackData: number[] = [];
  let prevTick = 0;
  for (const ev of events) {
    const delta = Math.max(0, ev.tick - prevTick);
    prevTick = ev.tick;
    trackData.push(...writeVarLen(delta), ...ev.bytes);
  }
  // End of Track
  trackData.push(0x00, 0xff, 0x2f, 0x00);

  const headerChunk = [
    0x4d, 0x54, 0x68, 0x64, // "MThd"
    ...uint32BE(6),
    ...uint16BE(0), // Format 0
    ...uint16BE(1), // 1 track
    ...uint16BE(tpq),
  ];

  const trackChunk = [
    0x4d, 0x54, 0x72, 0x6b, // "MTrk"
    ...uint32BE(trackData.length),
    ...trackData,
  ];

  const bytes = new Uint8Array([...headerChunk, ...trackChunk]);
  return new Blob([bytes], { type: 'audio/midi' });
}
