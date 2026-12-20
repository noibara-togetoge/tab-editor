import type { Beat, DurationValue, Measure, Note, Score, TimeSignature } from '../types/score';
import {
  beatDurationInQuarters,
  getEffectiveTimeSignature,
  getKeySignatureAlterations,
  getWrittenMidi,
  measureCapacityInQuarters,
  midiToStaffPitch,
} from '../utils/musicTheory';

export const STAFF_LINE_GAP = 9; // 5 lines -> 36px height
export const STAFF_HEIGHT = STAFF_LINE_GAP * 4;
export const TAB_LINE_GAP = 12; // 6 lines -> 60px height
export const TAB_HEIGHT = TAB_LINE_GAP * 5;

export const SYSTEM_TOP_PADDING = 54; // Room for section titles, high ledger lines, chords, beams
export const STAFF_TO_TAB_GAP = 64; // Generous room for Voice 2 downward bass stems & ledger lines
export const SYSTEM_BOTTOM_PADDING = 34;
export const SYSTEM_TOTAL_HEIGHT =
  SYSTEM_TOP_PADDING + STAFF_HEIGHT + STAFF_TO_TAB_GAP + TAB_HEIGHT + SYSTEM_BOTTOM_PADDING;

export interface LayoutNote {
  note: Note;
  stringNumber: number;
  fret: number;
  staffPosition: number;
  staffY: number;
  tabY: number;
  displayAccidental: '#' | 'b' | 'n' | null;
  noteheadShiftX: number; // for clustered 2nds
}

export interface LayoutBeat {
  measureIndex: number;
  voiceIndex: 0 | 1;
  beatIndex: number;
  beat: Beat;
  x: number;
  width: number;
  startQuarter: number;
  durationQuarters: number;
  notes: LayoutNote[];
  stemDirection: 'up' | 'down';
  stemX: number;
  stemStartY: number;
  stemEndY: number;
  beamed: boolean;
}

export interface LayoutBeamGroup {
  voiceIndex: 0 | 1;
  beats: LayoutBeat[];
  stemDirection: 'up' | 'down';
  y1: number;
  y2: number;
  x1: number;
  x2: number;
}

export interface LayoutTie {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  direction: 'up' | 'down';
  systemIndex: number;
}

export interface LayoutMeasure {
  measureIndex: number;
  systemIndex: number;
  measure: Measure;
  x: number;
  y: number;
  width: number;
  contentStartX: number;
  contentEndX: number;
  staffTopY: number;
  tabTopY: number;
  showClef: boolean;
  showKeySignature: boolean;
  showTimeSignature: boolean;
  timeSignature: TimeSignature;
  totalQuarters: number;
  beatsByVoice: [LayoutBeat[], LayoutBeat[]];
  beamGroups: LayoutBeamGroup[];
}

export interface LayoutSystem {
  systemIndex: number;
  y: number;
  height: number;
  measures: LayoutMeasure[];
  ties: LayoutTie[];
}

export interface ScoreLayout {
  width: number;
  height: number;
  systems: LayoutSystem[];
  measureMap: Map<number, LayoutMeasure>;
}

/**
 * Maps staffPosition (0 = E4 bottom line, 8 = F5 top line) to Y coordinate relative to staffTopY.
 */
export function staffPositionToY(staffTopY: number, staffPosition: number): number {
  const bottomLineY = staffTopY + STAFF_HEIGHT;
  return bottomLineY - staffPosition * (STAFF_LINE_GAP / 2);
}

/**
 * Maps stringNumber (1 = high E top line, 6 = low E bottom line) to Y coordinate relative to tabTopY.
 */
export function stringToTabY(tabTopY: number, stringNumber: number): number {
  return tabTopY + (stringNumber - 1) * TAB_LINE_GAP;
}

function estimateMeasureMinWidth(measure: Measure, isRowStart: boolean, showTimeSig: boolean, keySigCount: number): number {
  const v0Count = measure.voices[0]?.beats.length ?? 0;
  const v1Count = measure.voices[1]?.beats.length ?? 0;
  const maxBeats = Math.max(1, v0Count, v1Count);
  const headerPad = (isRowStart ? 50 + keySigCount * 9 : 14) + (showTimeSig ? 24 : 0);
  // Comfortable spacing for readable tab digits & standard notation
  const beatSpace = Math.max(120, maxBeats * 36 + 24);
  return headerPad + beatSpace;
}

export function computeScoreLayout(
  score: Score,
  canvasWidth: number,
  measuresPerRowOverride?: number,
): ScoreLayout {
  const sideMargin = canvasWidth < 560 ? 12 : 28;
  const usableWidth = Math.max(300, canvasWidth - sideMargin * 2);
  const keySigCount = Math.abs(score.keySignature);

  // Group measures into wrapped systems (rows)
  const rows: number[][] = [];
  let currentRow: number[] = [];
  let currentRowMinW = 0;

  const autoMaxPerRow =
    measuresPerRowOverride ??
    (canvasWidth < 500 ? 1 : canvasWidth < 760 ? 2 : canvasWidth < 1120 ? 3 : 4);

  for (let i = 0; i < score.measures.length; i++) {
    const isRowStart = currentRow.length === 0;
    const prevTs = i > 0 ? getEffectiveTimeSignature(score.measures, i - 1) : null;
    const curTs = getEffectiveTimeSignature(score.measures, i);
    const showTs = i === 0 || (prevTs !== null && (prevTs.numerator !== curTs.numerator || prevTs.denominator !== curTs.denominator));
    const minW = estimateMeasureMinWidth(score.measures[i], isRowStart, showTs, keySigCount);

    if (
      currentRow.length > 0 &&
      (currentRow.length >= autoMaxPerRow || currentRowMinW + minW > usableWidth)
    ) {
      rows.push(currentRow);
      currentRow = [i];
      currentRowMinW = estimateMeasureMinWidth(score.measures[i], true, showTs, keySigCount);
    } else {
      currentRow.push(i);
      currentRowMinW += minW;
    }
  }
  if (currentRow.length > 0) rows.push(currentRow);

  const systems: LayoutSystem[] = [];
  const measureMap = new Map<number, LayoutMeasure>();
  const topOffset = 16;

  for (let sysIdx = 0; sysIdx < rows.length; sysIdx++) {
    const rowIndices = rows[sysIdx];
    const sysY = topOffset + sysIdx * SYSTEM_TOTAL_HEIGHT;
    const staffTopY = sysY + SYSTEM_TOP_PADDING;
    const tabTopY = staffTopY + STAFF_HEIGHT + STAFF_TO_TAB_GAP;

    // Compute proportional widths to fill the row cleanly (just like published sheet music)
    const minWidths = rowIndices.map((mIdx, posInRow) => {
      const prevTs = mIdx > 0 ? getEffectiveTimeSignature(score.measures, mIdx - 1) : null;
      const curTs = getEffectiveTimeSignature(score.measures, mIdx);
      const showTs =
        mIdx === 0 ||
        (prevTs !== null &&
          (prevTs.numerator !== curTs.numerator || prevTs.denominator !== curTs.denominator));
      return estimateMeasureMinWidth(score.measures[mIdx], posInRow === 0, showTs, keySigCount);
    });
    const sumMin = minWidths.reduce((a, b) => a + b, 0);
    // Avoid overly stretched single-measure last row on desktop
    const targetRowWidth =
      rows.length > 1 && sysIdx === rows.length - 1 && rowIndices.length < autoMaxPerRow
        ? Math.min(usableWidth, Math.max(sumMin * 1.18, (usableWidth / autoMaxPerRow) * rowIndices.length))
        : usableWidth;

    const layoutMeasures: LayoutMeasure[] = [];
    let cursorX = sideMargin;

    for (let posInRow = 0; posInRow < rowIndices.length; posInRow++) {
      const mIdx = rowIndices[posInRow];
      const measure = score.measures[mIdx];
      const showClef = posInRow === 0;
      const showKeySignature = posInRow === 0 && keySigCount > 0;
      const prevTs = mIdx > 0 ? getEffectiveTimeSignature(score.measures, mIdx - 1) : null;
      const curTs = getEffectiveTimeSignature(score.measures, mIdx);
      const showTimeSignature =
        mIdx === 0 ||
        (prevTs !== null &&
          (prevTs.numerator !== curTs.numerator || prevTs.denominator !== curTs.denominator));

      const width = (minWidths[posInRow] / sumMin) * targetRowWidth;
      const leftPad =
        (showClef ? 42 : 14) +
        (showKeySignature ? keySigCount * 9 + 6 : 0) +
        (showTimeSignature ? 24 : 0) +
        (measure.doubleBarStart ? 6 : 0);
      const rightPad = 14;
      const contentStartX = cursorX + leftPad;
      const contentEndX = cursorX + width - rightPad;

      // Measure quarter span
      let totalQuarters = measureCapacityInQuarters(curTs);
      for (let v = 0; v < 2; v++) {
        const sum = (measure.voices[v]?.beats ?? []).reduce(
          (acc, bt) => acc + beatDurationInQuarters(bt),
          0,
        );
        if (sum > totalQuarters) totalQuarters = sum;
      }

      // Compute accidentals state per measure (key signature + active overrides)
      const keyAlts = getKeySignatureAlterations(score.keySignature);
      const activeAccidentals = new Map<string, '#' | 'b' | null>();

      const beatsByVoice: [LayoutBeat[], LayoutBeat[]] = [[], []];
      const contentSpan = Math.max(40, contentEndX - contentStartX);

      // Collect all unique time offsets across both voices to give smooth proportional horizontal placement
      for (let vIdx = 0; vIdx < 2; vIdx++) {
        const voice = measure.voices[vIdx as 0 | 1];
        if (!voice || voice.beats.length === 0) continue;

        let qOffset = 0;
        const stemDir: 'up' | 'down' = vIdx === 0 ? 'up' : 'down';

        for (let bIdx = 0; bIdx < voice.beats.length; bIdx++) {
          const beat = voice.beats[bIdx];
          const durQ = beatDurationInQuarters(beat);

          // Position note proportionally within the measure
          const ratio = totalQuarters > 0 ? qOffset / totalQuarters : 0;
          const nextRatio = totalQuarters > 0 ? Math.min(1, (qOffset + durQ) / totalQuarters) : 1;
          const x =
            voice.beats.length === 1 && beat.isRest && beat.duration === 1
              ? (contentStartX + contentEndX) / 2
              : contentStartX + ratio * contentSpan + 10;
          const beatW = Math.max(22, (nextRatio - ratio) * contentSpan);

          // Map notes to staff & tab positions
          const layoutNotes: LayoutNote[] = beat.notes
            .map((note) => {
              const writtenMidi = getWrittenMidi(score.tuning, note.string, note.fret);
              const pitch = midiToStaffPitch(writtenMidi, score.keySignature);
              const accKey = `${pitch.diatonicLetter}_${pitch.writtenOctave}`;
              const expectedAcc = activeAccidentals.has(accKey)
                ? activeAccidentals.get(accKey)!
                : (keyAlts[pitch.diatonicLetter] ?? null);

              let displayAccidental: '#' | 'b' | 'n' | null = null;
              if (!note.tied && !note.dead && pitch.accidental !== expectedAcc) {
                displayAccidental = pitch.accidental ?? 'n';
                activeAccidentals.set(accKey, pitch.accidental);
              }

              return {
                note,
                stringNumber: note.string,
                fret: note.fret,
                staffPosition: pitch.staffPosition,
                staffY: staffPositionToY(staffTopY, pitch.staffPosition),
                tabY: stringToTabY(tabTopY, note.string),
                displayAccidental,
                noteheadShiftX: 0,
              };
            })
            .sort((a, b) => a.staffPosition - b.staffPosition);

          // Offset adjacent 2nd intervals so noteheads don't overlap
          for (let k = 1; k < layoutNotes.length; k++) {
            if (Math.abs(layoutNotes[k].staffPosition - layoutNotes[k - 1].staffPosition) <= 1) {
              layoutNotes[k].noteheadShiftX = stemDir === 'up' ? 9.5 : -9.5;
            }
          }

          // Compute stem geometry
          let stemX = x + (stemDir === 'up' ? 4.6 : -4.6);
          let stemStartY = staffTopY + STAFF_HEIGHT / 2;
          let stemEndY = stemStartY + (stemDir === 'up' ? -28 : 28);

          if (layoutNotes.length > 0) {
            const lowestNote = layoutNotes[0]; // lowest pitch -> largest Y
            const highestNote = layoutNotes[layoutNotes.length - 1]; // highest pitch -> smallest Y
            const minStemLen = 27;

            if (stemDir === 'up') {
              stemStartY = lowestNote.staffY;
              stemEndY = Math.min(highestNote.staffY - minStemLen, staffTopY + 6);
            } else {
              stemStartY = highestNote.staffY;
              stemEndY = Math.max(lowestNote.staffY + minStemLen, staffTopY + STAFF_HEIGHT + 16);
            }
          }

          beatsByVoice[vIdx as 0 | 1].push({
            measureIndex: mIdx,
            voiceIndex: vIdx as 0 | 1,
            beatIndex: bIdx,
            beat,
            x,
            width: beatW,
            startQuarter: qOffset,
            durationQuarters: durQ,
            notes: layoutNotes,
            stemDirection: stemDir,
            stemX,
            stemStartY,
            stemEndY,
            beamed: false,
          });

          qOffset += durQ;
        }
      }

      // Compute beam groups per voice (beaming consecutive 8th/16th/32nd non-rest beats within quarter/half beat boundaries)
      const beamGroups: LayoutBeamGroup[] = [];
      for (let vIdx = 0; vIdx < 2; vIdx++) {
        const vBeats = beatsByVoice[vIdx as 0 | 1];
        const stemDir: 'up' | 'down' = vIdx === 0 ? 'up' : 'down';
        let run: LayoutBeat[] = [];

        const flushRun = () => {
          if (run.length >= 2) {
            const first = run[0];
            const last = run[run.length - 1];
            // Compute balanced beam slope clamped to look graceful
            let y1 = first.stemEndY;
            let y2 = last.stemEndY;
            const maxSlope = Math.min(10, Math.abs(last.stemX - first.stemX) * 0.16);
            const rawDiff = y2 - y1;
            if (Math.abs(rawDiff) > maxSlope) {
              const mid = (y1 + y2) / 2;
              const clamped = Math.sign(rawDiff) * maxSlope;
              y1 = mid - clamped / 2;
              y2 = mid + clamped / 2;
            }

            // Ensure every note in the run has at least 20px stem clearance to the beam
            const spanX = Math.max(1, last.stemX - first.stemX);
            let adjust = 0;
            for (const bt of run) {
              const t = (bt.stemX - first.stemX) / spanX;
              const beamYAtBt = y1 + (y2 - y1) * t;
              if (stemDir === 'up') {
                const topNoteY = bt.notes[bt.notes.length - 1]?.staffY ?? staffTopY;
                const clearance = topNoteY - beamYAtBt;
                if (clearance < 22) {
                  adjust = Math.min(adjust, -(22 - clearance));
                }
              } else {
                const botNoteY = bt.notes[0]?.staffY ?? staffTopY + STAFF_HEIGHT;
                const clearance = beamYAtBt - botNoteY;
                if (clearance < 22) {
                  adjust = Math.max(adjust, 22 - clearance);
                }
              }
            }
            y1 += adjust;
            y2 += adjust;

            for (const bt of run) {
              const t = (bt.stemX - first.stemX) / spanX;
              bt.stemEndY = y1 + (y2 - y1) * t;
              bt.beamed = true;
            }

            beamGroups.push({
              voiceIndex: vIdx as 0 | 1,
              beats: [...run],
              stemDirection: stemDir,
              x1: first.stemX,
              y1,
              x2: last.stemX,
              y2,
            });
          }
          run = [];
        };

        const groupSizeQ = curTs.denominator === 8 && curTs.numerator % 3 === 0 ? 1.5 : 1.0;

        for (const bt of vBeats) {
          const isBeamable =
            !bt.beat.isRest &&
            bt.notes.length > 0 &&
            (bt.beat.duration === 8 || bt.beat.duration === 16 || bt.beat.duration === 32);

          if (!isBeamable) {
            flushRun();
            continue;
          }

          if (run.length > 0) {
            const prev = run[run.length - 1];
            const prevGroup = Math.floor((prev.startQuarter + 0.001) / groupSizeQ);
            const currGroup = Math.floor((bt.startQuarter + 0.001) / groupSizeQ);
            if (currGroup !== prevGroup) {
              flushRun();
            }
          }
          run.push(bt);
        }
        flushRun();
      }

      const lm: LayoutMeasure = {
        measureIndex: mIdx,
        systemIndex: sysIdx,
        measure,
        x: cursorX,
        y: sysY,
        width,
        contentStartX,
        contentEndX,
        staffTopY,
        tabTopY,
        showClef,
        showKeySignature,
        showTimeSignature,
        timeSignature: curTs,
        totalQuarters,
        beatsByVoice,
        beamGroups,
      };
      layoutMeasures.push(lm);
      measureMap.set(mIdx, lm);
      cursorX += width;
    }

    systems.push({
      systemIndex: sysIdx,
      y: sysY,
      height: SYSTEM_TOTAL_HEIGHT,
      measures: layoutMeasures,
      ties: [],
    });
  }

  // Resolve all Ties (both intra-measure, cross-barline, and cross-system!)
  const lastNoteLoc = new Map<
    string,
    {
      systemIndex: number;
      measureIndex: number;
      x: number;
      staffY: number;
      fret: number;
      direction: 'up' | 'down';
    }
  >();

  for (let mIdx = 0; mIdx < score.measures.length; mIdx++) {
    const lm = measureMap.get(mIdx);
    if (!lm) continue;

    for (let vIdx = 0; vIdx < 2; vIdx++) {
      const beats = lm.beatsByVoice[vIdx as 0 | 1];
      for (const bt of beats) {
        if (bt.beat.isRest) continue;
        for (const ln of bt.notes) {
          const key = `${vIdx}_${ln.stringNumber}`;
          const tieDir: 'up' | 'down' = vIdx === 0 ? 'up' : 'down';
          const yOffset = tieDir === 'up' ? -5.5 : 5.5;

          if (ln.note.tied) {
            const prev = lastNoteLoc.get(key);
            if (prev && prev.fret === ln.fret) {
              if (prev.systemIndex === lm.systemIndex) {
                systems[lm.systemIndex].ties.push({
                  x1: prev.x + 6,
                  y1: prev.staffY + yOffset,
                  x2: bt.x - 6,
                  y2: ln.staffY + yOffset,
                  direction: tieDir,
                  systemIndex: lm.systemIndex,
                });
              } else {
                // Cross-line-wrap tie: draw graceful outgoing curve on previous system & incoming on current
                const prevMeasure = measureMap.get(prev.measureIndex);
                if (prevMeasure) {
                  systems[prev.systemIndex].ties.push({
                    x1: prev.x + 6,
                    y1: prev.staffY + yOffset,
                    x2: prevMeasure.x + prevMeasure.width - 2,
                    y2: prev.staffY + yOffset,
                    direction: tieDir,
                    systemIndex: prev.systemIndex,
                  });
                }
                systems[lm.systemIndex].ties.push({
                  x1: Math.max(lm.x + 4, lm.contentStartX - 16),
                  y1: ln.staffY + yOffset,
                  x2: bt.x - 6,
                  y2: ln.staffY + yOffset,
                  direction: tieDir,
                  systemIndex: lm.systemIndex,
                });
              }
            }
          }

          lastNoteLoc.set(key, {
            systemIndex: lm.systemIndex,
            measureIndex: mIdx,
            x: bt.x,
            staffY: ln.staffY,
            fret: ln.fret,
            direction: tieDir,
          });
        }
      }
    }
  }

  const totalHeight = topOffset + systems.length * SYSTEM_TOTAL_HEIGHT + 24;

  return {
    width: canvasWidth,
    height: Math.max(260, totalHeight),
    systems,
    measureMap,
  };
}

export function getBeamCount(duration: DurationValue): number {
  if (duration === 8) return 1;
  if (duration === 16) return 2;
  if (duration === 32) return 3;
  return 0;
}
