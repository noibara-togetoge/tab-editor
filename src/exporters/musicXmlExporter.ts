import type { DurationValue, Score } from '../types/score';
import {
  beatDurationInQuarters,
  getEffectiveTimeSignature,
  getWrittenMidi,
  INSTRUMENT_PRESETS,
} from '../utils/musicTheory';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const STEP_MAP: Array<{ step: string; alter: number }> = [
  { step: 'C', alter: 0 },
  { step: 'C', alter: 1 },
  { step: 'D', alter: 0 },
  { step: 'D', alter: 1 },
  { step: 'E', alter: 0 },
  { step: 'F', alter: 0 },
  { step: 'F', alter: 1 },
  { step: 'G', alter: 0 },
  { step: 'G', alter: 1 },
  { step: 'A', alter: 0 },
  { step: 'A', alter: 1 },
  { step: 'B', alter: 0 },
];

function durationTypeName(d: DurationValue): string {
  switch (d) {
    case 1:
      return 'whole';
    case 2:
      return 'half';
    case 4:
      return 'quarter';
    case 8:
      return 'eighth';
    case 16:
      return '16th';
    case 32:
      return '32nd';
  }
}

function midiToXmlPitch(midi: number): { step: string; alter: number; octave: number } {
  const octave = Math.floor(midi / 12) - 1;
  const semi = ((midi % 12) + 12) % 12;
  const { step, alter } = STEP_MAP[semi];
  return { step, alter, octave };
}

/**
 * Generates standard MusicXML 4.0 (.musicxml) with both Standard Notation pitch and Guitar TAB <technical> string/fret,
 * Capo, Tuning, Tempo, Multi-voice (<backup>), and Ties — compatible with Guitar Pro, MuseScore, Finale, Flat.io.
 */
export function exportScoreToMusicXml(score: Score): string {
  const divisions = 24; // 24 ticks per quarter note (cleanly divisible by 2, 3, 4, 6, 8)
  const preset = INSTRUMENT_PRESETS.find((p) => p.id === score.instrument) ?? INSTRUMENT_PRESETS[0];

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">',
    '<score-partwise version="4.0">',
    '  <work>',
    `    <work-title>${escapeXml(score.title || 'Untitled')}</work-title>`,
    '  </work>',
    '  <identification>',
    ...(score.artist ? [`    <creator type="composer">${escapeXml(score.artist)}</creator>`] : []),
    '    <encoding>',
    '      <software>FretCraft Tab Editor</software>',
    `      <encoding-date>${new Date().toISOString().slice(0, 10)}</encoding-date>`,
    '    </encoding>',
    '  </identification>',
    '  <part-list>',
    '    <score-part id="P1">',
    `      <part-name>${escapeXml(preset.shortName)}</part-name>`,
    '      <midi-instrument id="P1-I1">',
    '        <midi-channel>1</midi-channel>',
    `        <midi-program>${preset.midiProgram + 1}</midi-program>`,
    '      </midi-instrument>',
    '    </score-part>',
    '  </part-list>',
    '  <part id="P1">',
  ];

  // Tuning lines from string 6 (line 1 in MusicXML staff-tuning) up to string 1 (line 6)
  const tuningXml = [5, 4, 3, 2, 1, 0]
    .map((tuningIdx, i) => {
      const p = midiToXmlPitch(score.tuning[tuningIdx] ?? 40);
      return [
        `          <staff-tuning line="${i + 1}">`,
        `            <tuning-step>${p.step}</tuning-step>`,
        ...(p.alter !== 0 ? [`            <tuning-alter>${p.alter}</tuning-alter>`] : []),
        `            <tuning-octave>${p.octave}</tuning-octave>`,
        '          </staff-tuning>',
      ].join('\n');
    })
    .join('\n');

  for (let mIdx = 0; mIdx < score.measures.length; mIdx++) {
    const measure = score.measures[mIdx];
    const ts = getEffectiveTimeSignature(score.measures, mIdx);
    const prevTs = mIdx > 0 ? getEffectiveTimeSignature(score.measures, mIdx - 1) : null;
    const tsChanged =
      mIdx === 0 ||
      (prevTs !== null && (prevTs.numerator !== ts.numerator || prevTs.denominator !== ts.denominator));

    lines.push(`    <measure number="${mIdx + 1}">`);

    if (measure.doubleBarStart) {
      lines.push('      <barline location="left"><bar-style>light-light</bar-style></barline>');
    }

    if (mIdx === 0 || tsChanged) {
      lines.push('      <attributes>');
      if (mIdx === 0) {
        lines.push(`        <divisions>${divisions}</divisions>`);
        lines.push('        <key>');
        lines.push(`          <fifths>${score.keySignature}</fifths>`);
        lines.push('        </key>');
      }
      if (tsChanged) {
        lines.push('        <time>');
        lines.push(`          <beats>${ts.numerator}</beats>`);
        lines.push(`          <beat-type>${ts.denominator}</beat-type>`);
        lines.push('        </time>');
      }
      if (mIdx === 0) {
        lines.push('        <staves>2</staves>');
        lines.push('        <clef number="1"><sign>G</sign><line>2</line><clef-octave-change>-1</clef-octave-change></clef>');
        lines.push('        <clef number="2"><sign>TAB</sign><line>5</line></clef>');
        lines.push('        <staff-details number="2">');
        lines.push('          <staff-lines>6</staff-lines>');
        lines.push(tuningXml);
        if (score.capo > 0) {
          lines.push(`          <capo>${score.capo}</capo>`);
        }
        lines.push('        </staff-details>');
      }
      lines.push('      </attributes>');
    }

    if (mIdx === 0 || measure.tempo) {
      const bpm = measure.tempo ?? score.tempo;
      lines.push('      <direction placement="above">');
      lines.push('        <direction-type>');
      lines.push(`          <metronome><beat-unit>quarter</beat-unit><per-minute>${bpm}</per-minute></metronome>`);
      lines.push('        </direction-type>');
      lines.push(`        <sound tempo="${bpm}"/>`);
      lines.push('      </direction>');
    }

    if (measure.section) {
      lines.push('      <direction placement="above">');
      lines.push(`        <direction-type><rehearsal>${escapeXml(measure.section)}</rehearsal></direction-type>`);
      lines.push('      </direction>');
    }

    let v0DurationTotal = 0;

    for (let vIdx = 0; vIdx < 2; vIdx++) {
      const voice = measure.voices[vIdx as 0 | 1];
      if (!voice || voice.beats.length === 0) continue;

      if (vIdx === 1 && v0DurationTotal > 0) {
        lines.push(`      <backup><duration>${v0DurationTotal}</duration></backup>`);
      }

      for (const beat of voice.beats) {
        const durTicks = Math.max(1, Math.round(beatDurationInQuarters(beat) * divisions));
        if (vIdx === 0) v0DurationTotal += durTicks;

        if (beat.isRest || beat.notes.length === 0) {
          lines.push('      <note>');
          lines.push('        <rest/>');
          lines.push(`        <duration>${durTicks}</duration>`);
          lines.push(`        <voice>${vIdx + 1}</voice>`);
          lines.push(`        <type>${durationTypeName(beat.duration)}</type>`);
          if (beat.dotted) lines.push('        <dot/>');
          lines.push('        <staff>1</staff>');
          lines.push('      </note>');
        } else {
          beat.notes.forEach((note, nIdx) => {
            const writtenMidi = getWrittenMidi(score.tuning, note.string, note.fret);
            const p = midiToXmlPitch(writtenMidi);

            lines.push('      <note>');
            if (nIdx > 0) lines.push('        <chord/>');
            lines.push('        <pitch>');
            lines.push(`          <step>${p.step}</step>`);
            if (p.alter !== 0) lines.push(`          <alter>${p.alter}</alter>`);
            lines.push(`          <octave>${p.octave}</octave>`);
            lines.push('        </pitch>');
            lines.push(`        <duration>${durTicks}</duration>`);
            if (note.tied) lines.push('        <tie type="stop"/>');
            lines.push(`        <voice>${vIdx + 1}</voice>`);
            lines.push(`        <type>${durationTypeName(beat.duration)}</type>`);
            if (beat.dotted) lines.push('        <dot/>');
            lines.push(`        <stem>${vIdx === 0 ? 'up' : 'down'}</stem>`);
            lines.push('        <staff>2</staff>');
            lines.push('        <notations>');
            if (note.tied) lines.push('          <tied type="stop"/>');
            lines.push('          <technical>');
            lines.push(`            <string>${note.string}</string>`);
            lines.push(`            <fret>${note.fret}</fret>`);
            if (note.harmonic) lines.push('            <harmonic/>');
            lines.push('          </technical>');
            lines.push('        </notations>');
            lines.push('      </note>');
          });
        }
      }
    }

    if (mIdx === score.measures.length - 1) {
      lines.push('      <barline location="right"><bar-style>light-heavy</bar-style></barline>');
    }

    lines.push('    </measure>');
  }

  lines.push('  </part>');
  lines.push('</score-partwise>');
  return lines.join('\n');
}
