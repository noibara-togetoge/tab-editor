import React, { useMemo } from 'react';
import type { CursorPosition, Score } from '../types/score';
import {
  computeScoreLayout,
  getBeamCount,
  STAFF_HEIGHT,
  STAFF_LINE_GAP,
  staffPositionToY,
  stringToTabY,
  TAB_HEIGHT,
  TAB_LINE_GAP,
  type LayoutBeat,
  type LayoutMeasure,
} from './layoutEngine';
import {
  buildFlagPath,
  buildTiePath,
  EIGHTH_REST_PATH,
  FLAT_PATH,
  NATURAL_PATH,
  QUARTER_REST_PATH,
  SHARP_PATH,
  SIXTEENTH_REST_PATH,
  TREBLE_CLEF_PATH,
} from './musicGlyphs';

const SHARP_STAFF_POS = [8, 5, 9, 6, 3, 7, 4];
const FLAT_STAFF_POS = [4, 7, 3, 6, 2, 5, 1];

export interface PlaybackVisualCursor {
  isPlaying: boolean;
  measureIndex: number;
  beatProgress: number; // 0..1
}

export interface ScoreSvgProps {
  score: Score;
  width: number;
  cursor?: CursorPosition;
  playback?: PlaybackVisualCursor;
  interactive?: boolean;
  measuresPerRow?: number;
  showTitleHeader?: boolean;
  onSelectCell?: (pos: CursorPosition) => void;
  onSelectMeasure?: (measureIndex: number) => void;
  svgRef?: React.RefObject<SVGSVGElement | null>;
}

const PAPER_BG = '#FAF9F6';
const ACTIVE_MEASURE_BG = '#FEF7C8';
const INK_COLOR = '#18181b';
const STAFF_LINE_COLOR = '#64748b';
const TAB_LINE_COLOR = '#94a3b8';

function renderRestGlyph(beat: LayoutBeat, staffTopY: number, isSelected: boolean) {
  const fill = isSelected ? '#4f46e5' : INK_COLOR;
  const midY = staffTopY + STAFF_HEIGHT / 2;
  const yOffset = beat.voiceIndex === 0 ? (beat.beat.duration === 1 ? 0 : -2) : 14;
  const cx = beat.x;
  const cy = midY + yOffset;
  const dur = beat.beat.duration;

  let glyph: React.ReactNode = null;
  if (dur === 1) {
    // Whole rest hangs from 4th line (staffTopY + STAFF_LINE_GAP)
    glyph = (
      <rect
        x={cx - 5.5}
        y={staffTopY + STAFF_LINE_GAP}
        width={11}
        height={4.6}
        rx={0.5}
        fill={fill}
      />
    );
  } else if (dur === 2) {
    // Half rest sits on 3rd line (middle line)
    glyph = (
      <rect
        x={cx - 5.5}
        y={staffTopY + STAFF_LINE_GAP * 2 - 4.6}
        width={11}
        height={4.6}
        rx={0.5}
        fill={fill}
      />
    );
  } else if (dur === 4) {
    glyph = <path d={QUARTER_REST_PATH} transform={`translate(${cx}, ${cy}) scale(0.92)`} fill={fill} />;
  } else if (dur === 8) {
    glyph = <path d={EIGHTH_REST_PATH} transform={`translate(${cx}, ${cy}) scale(0.95)`} fill={fill} />;
  } else {
    glyph = <path d={SIXTEENTH_REST_PATH} transform={`translate(${cx}, ${cy}) scale(0.92)`} fill={fill} />;
  }

  return (
    <g>
      {glyph}
      {beat.beat.dotted && <circle cx={cx + 9.5} cy={cy - 2} r={1.8} fill={fill} />}
    </g>
  );
}

function renderAccidentalGlyph(acc: '#' | 'b' | 'n', x: number, y: number, fill: string) {
  const path = acc === '#' ? SHARP_PATH : acc === 'b' ? FLAT_PATH : NATURAL_PATH;
  return <path d={path} transform={`translate(${x}, ${y}) scale(0.84)`} fill={fill} />;
}

export const ScoreSvg: React.FC<ScoreSvgProps> = ({
  score,
  width,
  cursor,
  playback,
  interactive = true,
  measuresPerRow,
  showTitleHeader = false,
  onSelectCell,
  onSelectMeasure,
  svgRef,
}) => {
  const headerHeight = showTitleHeader ? 76 : 0;

  const layout = useMemo(
    () => computeScoreLayout(score, width, measuresPerRow),
    [score, width, measuresPerRow],
  );

  const totalSvgHeight = layout.height + headerHeight;

  const renderMeasure = (lm: LayoutMeasure) => {
    const isActiveMeasure = interactive && cursor?.measureIndex === lm.measureIndex;
    const isPlayingMeasure = playback?.isPlaying && playback.measureIndex === lm.measureIndex;
    const bgColor = isActiveMeasure || isPlayingMeasure ? ACTIVE_MEASURE_BG : PAPER_BG;

    const topStaffY = lm.staffTopY;
    const bottomStaffY = lm.staffTopY + STAFF_HEIGHT;
    const topTabY = lm.tabTopY;
    const bottomTabY = lm.tabTopY + TAB_HEIGHT;

    const isLastMeasureOfScore = lm.measureIndex === score.measures.length - 1;

    // Playhead X position if playing inside this measure
    const playheadX = isPlayingMeasure
      ? lm.contentStartX +
        Math.max(0, Math.min(1, playback.beatProgress)) * Math.max(10, lm.contentEndX - lm.contentStartX)
      : null;

    // Key signature glyph x start
    const keySigStartX = lm.x + (lm.showClef ? 38 : 10);
    const timeSigX =
      keySigStartX + (lm.showKeySignature ? Math.abs(score.keySignature) * 9 + 10 : 8);

    // Check if voice 2 has any actual notes in this measure
    const voice2HasNotes = lm.beatsByVoice[1].some((b) => !b.beat.isRest && b.notes.length > 0);

    return (
      <g key={lm.measure.id}>
        {/* Active / Playing Measure Soft Cream Highlight (like reference image) */}
        {(isActiveMeasure || isPlayingMeasure) && (
          <rect
            x={lm.x}
            y={lm.y + 8}
            width={lm.width}
            height={bottomTabY - (lm.y + 8) + 12}
            fill={ACTIVE_MEASURE_BG}
            opacity={0.72}
          />
        )}

        {/* Capo Indicator on Measure 1 */}
        {lm.measureIndex === 0 && score.capo > 0 && (
          <text
            x={lm.x + 8}
            y={topStaffY - 22}
            fontSize="13.5"
            fontFamily="'Noto Serif', Georgia, serif"
            fill="#1f2937"
          >
            Capo. fret {score.capo}
          </text>
        )}

        {/* Section Header (e.g., Intro, A, Chorus) */}
        {lm.measure.section && (
          <text
            x={lm.x + (lm.measure.doubleBarStart ? 6 : 2)}
            y={topStaffY - 34}
            fontSize="17"
            fontWeight="700"
            fontFamily="'Noto Serif', Georgia, serif"
            fill="#111827"
          >
            {lm.measure.section}
          </text>
        )}

        {/* Tempo Change Marking (if set on measure or M1 when header shown) */}
        {lm.measure.tempo && (
          <text
            x={lm.x + 42}
            y={topStaffY - 22}
            fontSize="11.5"
            fontWeight="600"
            fontFamily="'Inter', sans-serif"
            fill="#374151"
          >
            ♩= {lm.measure.tempo}
          </text>
        )}

        {/* Measure Number (subtle above left barline, matching reference image) */}
        {lm.measureIndex > 0 && (
          <text
            x={lm.x - 1}
            y={topStaffY - 6}
            fontSize="10.5"
            fontFamily="'Inter', sans-serif"
            fill="#6b7280"
          >
            {lm.measureIndex + 1}
          </text>
        )}

        {/* 5 Standard Notation Staff Lines */}
        {[0, 1, 2, 3, 4].map((lineIdx) => {
          const ly = topStaffY + lineIdx * STAFF_LINE_GAP;
          return (
            <line
              key={`st_${lineIdx}`}
              x1={lm.x}
              y1={ly}
              x2={lm.x + lm.width}
              y2={ly}
              stroke={STAFF_LINE_COLOR}
              strokeWidth={0.95}
            />
          );
        })}

        {/* 6 Guitar TAB Lines */}
        {[0, 1, 2, 3, 4, 5].map((lineIdx) => {
          const ly = topTabY + lineIdx * TAB_LINE_GAP;
          return (
            <line
              key={`tb_${lineIdx}`}
              x1={lm.x}
              y1={ly}
              x2={lm.x + lm.width}
              y2={ly}
              stroke={TAB_LINE_COLOR}
              strokeWidth={0.95}
            />
          );
        })}

        {/* Left Barline / System Connector */}
        {lm.showClef ? (
          <line
            x1={lm.x}
            y1={topStaffY}
            x2={lm.x}
            y2={bottomTabY}
            stroke={INK_COLOR}
            strokeWidth={1.6}
          />
        ) : (
          <>
            <line x1={lm.x} y1={topStaffY} x2={lm.x} y2={bottomStaffY} stroke="#334155" strokeWidth={1.1} />
            <line x1={lm.x} y1={topTabY} x2={lm.x} y2={bottomTabY} stroke="#334155" strokeWidth={1.1} />
          </>
        )}

        {/* Double Barline Start (like Measure 2 Intro in reference image) */}
        {lm.measure.doubleBarStart && (
          <>
            <line x1={lm.x + 3.5} y1={topStaffY} x2={lm.x + 3.5} y2={bottomStaffY} stroke="#1f2937" strokeWidth={1.15} />
            <line x1={lm.x + 3.5} y1={topTabY} x2={lm.x + 3.5} y2={bottomTabY} stroke="#1f2937" strokeWidth={1.15} />
          </>
        )}

        {/* Right Barline (Final double thin-thick on last measure) */}
        {isLastMeasureOfScore ? (
          <>
            <line x1={lm.x + lm.width - 5} y1={topStaffY} x2={lm.x + lm.width - 5} y2={bottomStaffY} stroke={INK_COLOR} strokeWidth={1.1} />
            <line x1={lm.x + lm.width - 1.5} y1={topStaffY} x2={lm.x + lm.width - 1.5} y2={bottomStaffY} stroke={INK_COLOR} strokeWidth={3.2} />
            <line x1={lm.x + lm.width - 5} y1={topTabY} x2={lm.x + lm.width - 5} y2={bottomTabY} stroke={INK_COLOR} strokeWidth={1.1} />
            <line x1={lm.x + lm.width - 1.5} y1={topTabY} x2={lm.x + lm.width - 1.5} y2={bottomTabY} stroke={INK_COLOR} strokeWidth={3.2} />
          </>
        ) : (
          <>
            <line x1={lm.x + lm.width} y1={topStaffY} x2={lm.x + lm.width} y2={bottomStaffY} stroke="#334155" strokeWidth={1.1} />
            <line x1={lm.x + lm.width} y1={topTabY} x2={lm.x + lm.width} y2={bottomTabY} stroke="#334155" strokeWidth={1.1} />
          </>
        )}

        {/* Treble Clef & TAB Label on first measure of each row */}
        {lm.showClef && (
          <g>
            <path
              d={TREBLE_CLEF_PATH}
              transform={`translate(${lm.x + 17}, ${topStaffY + STAFF_LINE_GAP * 2.15}) scale(0.84)`}
              fill={INK_COLOR}
            />
            <text
              x={lm.x + 17}
              y={topTabY + 18}
              textAnchor="middle"
              fontSize="14.5"
              fontWeight="700"
              fontFamily="'Inter', sans-serif"
              fill="#334155"
            >
              T
            </text>
            <text
              x={lm.x + 17}
              y={topTabY + 35}
              textAnchor="middle"
              fontSize="14.5"
              fontWeight="700"
              fontFamily="'Inter', sans-serif"
              fill="#334155"
            >
              A
            </text>
            <text
              x={lm.x + 17}
              y={topTabY + 52}
              textAnchor="middle"
              fontSize="14.5"
              fontWeight="700"
              fontFamily="'Inter', sans-serif"
              fill="#334155"
            >
              B
            </text>
          </g>
        )}

        {/* Key Signature Sharps / Flats */}
        {lm.showKeySignature && score.keySignature !== 0 && (
          <g>
            {Array.from({ length: Math.abs(score.keySignature) }).map((_, i) => {
              const isSharp = score.keySignature > 0;
              const sp = isSharp ? SHARP_STAFF_POS[i] : FLAT_STAFF_POS[i];
              const ky = staffPositionToY(topStaffY, sp);
              return (
                <g key={`ks_${i}`}>
                  {renderAccidentalGlyph(isSharp ? '#' : 'b', keySigStartX + i * 8.5, ky, INK_COLOR)}
                </g>
              );
            })}
          </g>
        )}

        {/* Time Signature */}
        {lm.showTimeSignature && (
          <g>
            <text
              x={timeSigX}
              y={topStaffY + STAFF_LINE_GAP * 1.85}
              textAnchor="middle"
              fontSize="18"
              fontWeight="700"
              fontFamily="'Noto Serif', Georgia, serif"
              fill={INK_COLOR}
            >
              {lm.timeSignature.numerator}
            </text>
            <text
              x={timeSigX}
              y={topStaffY + STAFF_LINE_GAP * 3.85}
              textAnchor="middle"
              fontSize="18"
              fontWeight="700"
              fontFamily="'Noto Serif', Georgia, serif"
              fill={INK_COLOR}
            >
              {lm.timeSignature.denominator}
            </text>
          </g>
        )}

        {/* Clickable Measure Background for quick selection */}
        {interactive && (
          <rect
            x={lm.x}
            y={lm.y + 8}
            width={lm.width}
            height={bottomTabY - (lm.y + 8) + 12}
            fill="transparent"
            className="cursor-pointer"
            onClick={() => onSelectMeasure?.(lm.measureIndex)}
          />
        )}

        {/* Beams for both voices */}
        {lm.beamGroups.map((bg, idx) => {
          const sign = bg.stemDirection === 'up' ? 1 : -1;
          const beamThickness = 3.8;
          const drawBeamPolygon = (x1: number, y1: number, x2: number, y2: number, offsetIdx: number) => {
            const dy = sign * offsetIdx * 6.2;
            return (
              <polygon
                key={`bm_${idx}_${offsetIdx}_${x1.toFixed(1)}`}
                points={`${x1},${y1 + dy} ${x2},${y2 + dy} ${x2},${y2 + dy + sign * beamThickness} ${x1},${y1 + dy + sign * beamThickness}`}
                fill={INK_COLOR}
              />
            );
          };

          const spanX = Math.max(1, bg.x2 - bg.x1);
          const beamAtX = (bx: number) => bg.y1 + ((bg.y2 - bg.y1) * (bx - bg.x1)) / spanX;

          // Secondary beams for 16th / 32nd notes
          const extraBeams: React.ReactNode[] = [];
          for (let level = 2; level <= 3; level++) {
            let startB: LayoutBeat | null = null;
            let prevB: LayoutBeat | null = null;
            for (const bt of bg.beats) {
              const count = getBeamCount(bt.beat.duration);
              if (count >= level) {
                if (!startB) startB = bt;
                prevB = bt;
              } else {
                if (startB && prevB) {
                  const sx1 = startB === prevB ? startB.stemX - 7 : startB.stemX;
                  const sx2 = startB === prevB ? startB.stemX : prevB.stemX;
                  extraBeams.push(drawBeamPolygon(sx1, beamAtX(sx1), sx2, beamAtX(sx2), level - 1));
                }
                startB = null;
                prevB = null;
              }
            }
            if (startB && prevB) {
              const sx1 = startB === prevB ? Math.max(bg.x1, startB.stemX - 8) : startB.stemX;
              const sx2 = startB === prevB ? Math.min(bg.x2, startB.stemX + (startB === bg.beats[0] ? 8 : 0)) : prevB.stemX;
              extraBeams.push(drawBeamPolygon(sx1, beamAtX(sx1), sx2, beamAtX(sx2), level - 1));
            }
          }

          return (
            <g key={`bgrp_${idx}`}>
              {drawBeamPolygon(bg.x1, bg.y1, bg.x2, bg.y2, 0)}
              {extraBeams}
            </g>
          );
        })}

        {/* Render Notes, Stems, Flags, Rests, Techniques, and TAB digits for both voices */}
        {[0, 1].map((vIdx) => {
          const beats = lm.beatsByVoice[vIdx as 0 | 1];
          // If voice 2 has no notes and isn't currently active in this measure, skip empty rests
          const isVoiceActiveHere =
            interactive && cursor?.measureIndex === lm.measureIndex && cursor?.voiceIndex === vIdx;
          if (vIdx === 1 && !voice2HasNotes && !isVoiceActiveHere) {
            return null;
          }

          return beats.map((bt) => {
            const isBeatSelected =
              interactive &&
              cursor?.measureIndex === lm.measureIndex &&
              cursor?.voiceIndex === vIdx &&
              cursor?.beatIndex === bt.beatIndex;

            const isHollow = bt.beat.duration === 1 || bt.beat.duration === 2;
            const hasStem = bt.beat.duration !== 1;
            const flagCount = bt.beamed ? 0 : getBeamCount(bt.beat.duration);
            const noteColor = isBeatSelected ? '#4338ca' : INK_COLOR;

            // Compute ledger lines for all notes in this beat
            const ledgerLinePositions = new Set<number>();
            for (const ln of bt.notes) {
              if (ln.staffPosition <= -2) {
                for (let p = -2; p >= ln.staffPosition; p -= 2) {
                  ledgerLinePositions.add(p);
                }
              }
              if (ln.staffPosition >= 10) {
                for (let p = 10; p <= ln.staffPosition; p += 2) {
                  ledgerLinePositions.add(p);
                }
              }
            }

            return (
              <g key={bt.beat.id}>
                {/* Chord Symbol & Beat Technique Annotations */}
                {bt.beat.chordName && (
                  <text
                    x={bt.x}
                    y={topStaffY - 22}
                    textAnchor="middle"
                    fontSize="11.5"
                    fontWeight="700"
                    fontFamily="'Inter', sans-serif"
                    fill="#1e293b"
                  >
                    {bt.beat.chordName}
                  </text>
                )}
                {bt.beat.palmMute && (
                  <text
                    x={bt.x}
                    y={topTabY - 7}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="700"
                    fontStyle="italic"
                    fontFamily="'Inter', sans-serif"
                    fill="#475569"
                  >
                    P.M.
                  </text>
                )}
                {bt.beat.letRing && (
                  <text
                    x={bt.x}
                    y={topTabY - 7}
                    textAnchor="middle"
                    fontSize="8.8"
                    fontStyle="italic"
                    fontFamily="'Inter', sans-serif"
                    fill="#475569"
                  >
                    let ring
                  </text>
                )}

                {/* Standard Staff: Rest or Notes */}
                {bt.beat.isRest || bt.notes.length === 0 ? (
                  renderRestGlyph(bt, topStaffY, isBeatSelected)
                ) : (
                  <g>
                    {/* Ledger Lines */}
                    {Array.from(ledgerLinePositions).map((sp) => {
                      const ly = staffPositionToY(topStaffY, sp);
                      return (
                        <line
                          key={`led_${sp}`}
                          x1={bt.x - 8.5}
                          y1={ly}
                          x2={bt.x + 8.5}
                          y2={ly}
                          stroke="#334155"
                          strokeWidth={1.05}
                        />
                      );
                    })}

                    {/* Stem */}
                    {hasStem && (
                      <line
                        x1={bt.stemX}
                        y1={bt.stemStartY}
                        x2={bt.stemX}
                        y2={bt.stemEndY}
                        stroke={noteColor}
                        strokeWidth={1.35}
                      />
                    )}

                    {/* Flags (when unbeamed 8th/16th/32nd) */}
                    {flagCount > 0 &&
                      Array.from({ length: flagCount }).map((_, fIdx) => (
                        <path
                          key={`fl_${fIdx}`}
                          d={buildFlagPath(bt.stemDirection, fIdx)}
                          transform={`translate(${bt.stemX}, ${bt.stemEndY})`}
                          fill={noteColor}
                        />
                      ))}

                    {/* Noteheads, Accidentals, Dots */}
                    {bt.notes.map((ln) => {
                      const nx = bt.x + ln.noteheadShiftX;
                      const ny = ln.staffY;
                      const isStringSelected =
                        isBeatSelected && cursor?.stringNumber === ln.stringNumber;
                      const headFill = isStringSelected ? '#4f46e5' : noteColor;

                      return (
                        <g key={`nh_${ln.stringNumber}`}>
                          {ln.displayAccidental &&
                            renderAccidentalGlyph(ln.displayAccidental, nx - 11.5, ny, headFill)}

                          {ln.note.dead ? (
                            <g stroke={headFill} strokeWidth={1.6}>
                              <line x1={nx - 4} y1={ny - 4} x2={nx + 4} y2={ny + 4} />
                              <line x1={nx - 4} y1={ny + 4} x2={nx + 4} y2={ny - 4} />
                            </g>
                          ) : ln.note.harmonic ? (
                            <polygon
                              points={`${nx},${ny - 4.4} ${nx + 5.2},${ny} ${nx},${ny + 4.4} ${nx - 5.2},${ny}`}
                              fill={PAPER_BG}
                              stroke={headFill}
                              strokeWidth={1.5}
                            />
                          ) : (
                            <ellipse
                              cx={nx}
                              cy={ny}
                              rx={4.9}
                              ry={3.5}
                              transform={`rotate(-22 ${nx} ${ny})`}
                              fill={isHollow ? bgColor : headFill}
                              stroke={headFill}
                              strokeWidth={isHollow ? 1.7 : 0.6}
                            />
                          )}

                          {/* Augmentation Dot */}
                          {bt.beat.dotted && (
                            <circle
                              cx={nx + 8.5}
                              cy={ln.staffPosition % 2 === 0 ? ny - 2.4 : ny}
                              r={1.75}
                              fill={headFill}
                            />
                          )}
                        </g>
                      );
                    })}
                  </g>
                )}

                {/* TAB Staff Digits */}
                {!bt.beat.isRest &&
                  bt.notes.map((ln) => {
                    const isStringSelected =
                      isBeatSelected && cursor?.stringNumber === ln.stringNumber;
                    // For mid-measure tied bass notes (Voice 2), keep TAB clean unless selected (matches screenshot!)
                    const hideMidMeasureBassTie =
                      vIdx === 1 && ln.note.tied && bt.beatIndex > 0 && !isStringSelected;
                    if (hideMidMeasureBassTie) return null;

                    let label = String(ln.fret);
                    if (ln.note.dead) label = 'X';
                    else if (ln.note.harmonic) label = `<${ln.fret}>`;
                    else if (ln.note.tied || ln.note.ghost) label = `(${ln.fret})`;

                    const boxW = Math.max(13, label.length * 7.2 + 5);

                    return (
                      <g key={`tab_${ln.stringNumber}`}>
                        {/* Clean background cutout so TAB string doesn't strike through digit */}
                        <rect
                          x={bt.x - boxW / 2}
                          y={ln.tabY - 6.5}
                          width={boxW}
                          height={13}
                          rx={2.5}
                          fill={isStringSelected ? '#4f46e5' : bgColor}
                        />
                        <text
                          x={bt.x}
                          y={ln.tabY + 4.2}
                          textAnchor="middle"
                          fontSize="12"
                          fontWeight={isStringSelected ? '700' : '600'}
                          fontFamily="'Inter', 'JetBrains Mono', sans-serif"
                          fill={isStringSelected ? '#ffffff' : ln.note.tied ? '#3f3f46' : '#111827'}
                        >
                          {label}
                        </text>

                        {/* Technique Indicators on TAB */}
                        {ln.note.hammerOn && (
                          <g>
                            <path
                              d={`M ${bt.x + 4} ${ln.tabY - 7} Q ${bt.x + 14} ${ln.tabY - 14} ${bt.x + 24} ${ln.tabY - 7}`}
                              fill="none"
                              stroke="#475569"
                              strokeWidth={1.1}
                            />
                            <text
                              x={bt.x + 14}
                              y={ln.tabY - 12}
                              textAnchor="middle"
                              fontSize="8.5"
                              fontWeight="700"
                              fill="#475569"
                            >
                              H/P
                            </text>
                          </g>
                        )}
                        {ln.note.slide && (
                          <line
                            x1={bt.x + 7}
                            y1={ln.note.slide === 'up' ? ln.tabY + 3 : ln.tabY - 3}
                            x2={bt.x + 20}
                            y2={ln.note.slide === 'up' ? ln.tabY - 4 : ln.tabY + 4}
                            stroke="#475569"
                            strokeWidth={1.3}
                          />
                        )}
                        {ln.note.bend && ln.note.bend > 0 && (
                          <g>
                            <path
                              d={`M ${bt.x + 7} ${ln.tabY} Q ${bt.x + 13} ${ln.tabY} ${bt.x + 13} ${ln.tabY - 11}`}
                              fill="none"
                              stroke="#475569"
                              strokeWidth={1.15}
                            />
                            <polygon
                              points={`${bt.x + 13},${ln.tabY - 14} ${bt.x + 10.5},${ln.tabY - 9.5} ${bt.x + 15.5},${ln.tabY - 9.5}`}
                              fill="#475569"
                            />
                          </g>
                        )}
                        {ln.note.vibrato && (
                          <text
                            x={bt.x}
                            y={topTabY - 7}
                            textAnchor="middle"
                            fontSize="11"
                            fill="#475569"
                          >
                            〰
                          </text>
                        )}
                      </g>
                    );
                  })}

                {/* Interactive Hitboxes for every String × Beat */}
                {interactive &&
                  [1, 2, 3, 4, 5, 6].map((strNum) => {
                    const sy = stringToTabY(topTabY, strNum);
                    const hasNoteOnThisString = bt.notes.some((n) => n.stringNumber === strNum);
                    const isFocusedCell = isBeatSelected && cursor?.stringNumber === strNum;

                    // Only create empty-cell hitboxes for the active voice (or when a note exists on the other voice)
                    const shouldCapture =
                      cursor?.voiceIndex === vIdx || hasNoteOnThisString;
                    if (!shouldCapture) return null;

                    return (
                      <g
                        key={`hit_${vIdx}_${bt.beatIndex}_${strNum}`}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectCell?.({
                            measureIndex: lm.measureIndex,
                            voiceIndex: vIdx as 0 | 1,
                            beatIndex: bt.beatIndex,
                            stringNumber: strNum,
                          });
                        }}
                      >
                        {isFocusedCell && !hasNoteOnThisString && (
                          <rect
                            x={bt.x - 10}
                            y={sy - 6.5}
                            width={20}
                            height={13}
                            rx={3}
                            fill="rgba(79, 70, 229, 0.16)"
                            stroke="#4f46e5"
                            strokeWidth={1.5}
                          />
                        )}
                        {isFocusedCell && hasNoteOnThisString && (
                          <rect
                            x={bt.x - 12}
                            y={sy - 7.5}
                            width={24}
                            height={15}
                            rx={3.5}
                            fill="none"
                            stroke="#4f46e5"
                            strokeWidth={1.6}
                          />
                        )}
                        <rect
                          x={bt.x - Math.min(18, bt.width / 2)}
                          y={sy - TAB_LINE_GAP / 2}
                          width={Math.min(36, Math.max(22, bt.width))}
                          height={TAB_LINE_GAP}
                          fill="transparent"
                        />
                      </g>
                    );
                  })}
              </g>
            );
          });
        })}

        {/* Smooth Playback Cursor Line (sky-blue vertical bar matching reference image) */}
        {playheadX !== null && (
          <line
            x1={playheadX}
            y1={lm.y + 8}
            x2={playheadX}
            y2={bottomTabY + 12}
            stroke="#38bdf8"
            strokeWidth={2.2}
            opacity={0.92}
            pointerEvents="none"
          />
        )}
      </g>
    );
  };

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      width={layout.width}
      height={totalSvgHeight}
      viewBox={`0 0 ${layout.width} ${totalSvgHeight}`}
      className="block select-none"
      style={{ backgroundColor: PAPER_BG }}
    >
      {/* Paper Background */}
      <rect x={0} y={0} width={layout.width} height={totalSvgHeight} fill={PAPER_BG} />

      {/* Optional Printed Score Title Header (for SVG/PNG/PDF Export & Print View) */}
      {showTitleHeader && (
        <g>
          <text
            x={layout.width / 2}
            y={34}
            textAnchor="middle"
            fontSize="22"
            fontWeight="700"
            fontFamily="'Noto Serif', Georgia, serif"
            fill="#0f172a"
          >
            {score.title || 'Untitled Score'}
          </text>
          {score.artist && (
            <text
              x={layout.width / 2}
              y={54}
              textAnchor="middle"
              fontSize="12.5"
              fontFamily="'Inter', sans-serif"
              fill="#475569"
            >
              {score.artist}
            </text>
          )}
          <text
            x={28}
            y={68}
            fontSize="11"
            fontFamily="'Inter', sans-serif"
            fill="#64748b"
          >
            ♩= {score.tempo}   |   Tuning: {score.tuningName}
            {score.capo > 0 ? `   |   Capo ${score.capo}` : ''}
          </text>
        </g>
      )}

      <g transform={`translate(0, ${headerHeight})`}>
        {layout.systems.map((sys) => (
          <g key={`sys_${sys.systemIndex}`}>
            {sys.measures.map(renderMeasure)}

            {/* Ties for this system (rendered on top of barlines cleanly) */}
            {sys.ties.map((tie, idx) => (
              <path
                key={`tie_${sys.systemIndex}_${idx}`}
                d={buildTiePath(tie.x1, tie.y1, tie.x2, tie.y2, tie.direction)}
                fill={INK_COLOR}
                pointerEvents="none"
              />
            ))}
          </g>
        ))}
      </g>
    </svg>
  );
};
