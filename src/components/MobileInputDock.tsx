import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eraser,
  Plus,
  Undo2,
} from 'lucide-react';
import type { Beat, CursorPosition, DurationValue, Note } from '../types/score';
import { midiToNoteLabel } from '../utils/musicTheory';
import type { NoteTechniqueKey } from '../utils/scoreMutations';

interface MobileInputDockProps {
  cursor: CursorPosition;
  tuning: number[];
  selectedBeat?: Beat;
  selectedNote?: Note;
  canUndo: boolean;
  onInputFret: (fret: number, autoAdvance?: boolean) => void;
  onInputStringAndFret: (stringNum: number, fret: number) => void;
  onClearNote: () => void;
  onMoveCursor: (dir: 'left' | 'right' | 'up' | 'down') => void;
  onSetDuration: (d: DurationValue) => void;
  onToggleDot: () => void;
  onToggleTie: () => void;
  onToggleRest: () => void;
  onChangeVoice: (v: 0 | 1) => void;
  onToggleTech: (tech: NoteTechniqueKey) => void;
  onToggleBeatFlag: (flag: 'palmMute' | 'letRing') => void;
  onInsertBeat: () => void;
  onAddMeasure: () => void;
  onUndo: () => void;
}

export const MobileInputDock: React.FC<MobileInputDockProps> = ({
  cursor,
  tuning,
  selectedBeat,
  selectedNote,
  canUndo,
  onInputFret,
  onInputStringAndFret,
  onClearNote,
  onMoveCursor,
  onSetDuration,
  onToggleDot,
  onToggleTie,
  onToggleRest,
  onChangeVoice,
  onToggleTech,
  onToggleBeatFlag,
  onInsertBeat,
  onAddMeasure,
  onUndo,
}) => {
  const [tab, setTab] = useState<'numpad' | 'fretboard' | 'rhythm'>('numpad');
  const [highFrets, setHighFrets] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(true);

  const fretNumbers = highFrets
    ? [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]
    : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  const stringLabels = tuning.map((m) => midiToNoteLabel(m).replace(/\d+$/, ''));

  return (
    <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 shadow-[0_-8px_28px_-12px_rgba(15,23,42,0.18)] backdrop-blur-md">
      {/* Compact Header Strip */}
      <div className="mx-auto flex max-w-[960px] items-center justify-between gap-2 border-b border-slate-100 px-3 py-1.5">
        <div className="flex items-center gap-1">
          {(
            [
              { id: 'numpad', label: '数字パッド' },
              { id: 'fretboard', label: '指板タッチ' },
              { id: 'rhythm', label: '音価・奏法' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setTab(item.id);
                setCollapsed(false);
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                tab === item.id && !collapsed
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="hidden rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600 sm:inline">
            M{cursor.measureIndex + 1} · {cursor.stringNumber}弦 ({stringLabels[cursor.stringNumber - 1]}) · V{cursor.voiceIndex + 1}
          </span>
          <button
            onClick={onUndo}
            disabled={!canUndo}
            title="元に戻す"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 sm:hidden"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            {collapsed ? '開く' : '畳む'}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="mx-auto max-w-[960px] px-3 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
          {/* TAB 1: Fast Fret Numpad + Navigation D-Pad */}
          {tab === 'numpad' && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                {/* Arrow Navigation */}
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onMoveCursor('left')}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 active:bg-slate-200"
                    aria-label="前の拍へ"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => onMoveCursor('up')}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 active:bg-slate-200"
                    aria-label="上の弦へ"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => onMoveCursor('down')}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 active:bg-slate-200"
                    aria-label="下の弦へ"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => onMoveCursor('right')}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 active:bg-slate-200"
                    aria-label="次の拍へ"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                {/* Quick Modifiers */}
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setAutoAdvance((v) => !v)}
                    className={`h-9 rounded-xl border px-2.5 text-[11px] font-semibold transition ${
                      autoAdvance
                        ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-500'
                    }`}
                  >
                    自動送り
                  </button>
                  <button
                    onClick={onToggleTie}
                    className={`h-9 rounded-xl border px-2.5 text-xs font-semibold ${
                      selectedNote?.tied
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    ⌒タイ
                  </button>
                  <button
                    onClick={onClearNote}
                    className="flex h-9 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 active:bg-rose-100"
                  >
                    <Eraser className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Fret Buttons Grid */}
              <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-14">
                {fretNumbers.map((f) => {
                  const isCurrent = selectedNote?.fret === f && !selectedNote.dead;
                  return (
                    <button
                      key={f}
                      onClick={() => onInputFret(f, autoAdvance)}
                      className={`flex h-10 items-center justify-center rounded-xl font-mono text-sm font-bold transition active:scale-95 ${
                        isCurrent
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'border border-slate-200 bg-slate-50 text-slate-800 hover:border-indigo-300 hover:bg-indigo-50'
                      }`}
                    >
                      {f}
                    </button>
                  );
                })}
                <button
                  onClick={() => setHighFrets((h) => !h)}
                  className="flex h-10 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-[11px] font-bold text-amber-800 active:scale-95"
                >
                  {highFrets ? '0-12' : '12-24'}
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: Interactive 6-String Visual Fretboard */}
          {tab === 'fretboard' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>ギター指板を直接タップして入力（横スクロールで15フレットまで対応）</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onMoveCursor('left')}
                    className="rounded-lg border border-slate-200 px-2 py-1 font-semibold text-slate-700"
                  >
                    ← 前拍
                  </button>
                  <button
                    onClick={() => onMoveCursor('right')}
                    className="rounded-lg border border-slate-200 px-2 py-1 font-semibold text-slate-700"
                  >
                    次拍 →
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-amber-900/20 bg-[#2b1f18] p-2 shadow-inner">
                <div className="min-w-[680px]">
                  {/* Fret number ruler */}
                  <div className="mb-1 grid grid-cols-16 text-center font-mono text-[10px] font-semibold text-amber-200/70">
                    {Array.from({ length: 16 }).map((_, f) => (
                      <div key={`fr_${f}`} className={[3, 5, 7, 9, 12, 15].includes(f) ? 'text-amber-300' : ''}>
                        {f === 0 ? 'OPEN' : f}
                      </div>
                    ))}
                  </div>

                  {/* 6 Guitar Strings */}
                  {[1, 2, 3, 4, 5, 6].map((strNum) => {
                    const noteOnStr = selectedBeat?.notes.find((n) => n.string === strNum);
                    return (
                      <div
                        key={`fb_s_${strNum}`}
                        className="relative grid h-7 grid-cols-16 items-center"
                      >
                        {/* Metallic string line */}
                        <div
                          className="pointer-events-none absolute inset-x-0 bg-gradient-to-b from-amber-100/80 to-amber-300/60"
                          style={{ height: `${1 + (strNum - 1) * 0.35}px` }}
                        />
                        {Array.from({ length: 16 }).map((_, fret) => {
                          const isActive = noteOnStr && !noteOnStr.dead && noteOnStr.fret === fret;
                          const isInlay =
                            strNum === 3 && [3, 5, 7, 9, 15].includes(fret);
                          const isDoubleInlay =
                            (strNum === 2 || strNum === 5) && fret === 12;

                          return (
                            <button
                              key={`cell_${strNum}_${fret}`}
                              onClick={() => onInputStringAndFret(strNum, fret)}
                              className={`relative z-10 flex h-full items-center justify-center border-r ${
                                fret === 0
                                  ? 'border-r-4 border-amber-100/90 bg-stone-900/70'
                                  : 'border-amber-200/25 hover:bg-white/10'
                              }`}
                            >
                              {(isInlay || isDoubleInlay) && !isActive && (
                                <span className="pointer-events-none h-2 w-2 rounded-full bg-amber-100/25" />
                              )}
                              {isActive && (
                                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-500 font-mono text-[11px] font-bold text-white shadow">
                                  {fret}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Rhythm, Voice, Techniques & Measures */}
          {tab === 'rhythm' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {([1, 2, 4, 8, 16, 32] as DurationValue[]).map((d) => (
                  <button
                    key={d}
                    onClick={() => onSetDuration(d)}
                    className={`h-9 min-w-[44px] rounded-xl border text-xs font-bold ${
                      (selectedBeat?.duration ?? 4) === d
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    1/{d}
                  </button>
                ))}
                <button
                  onClick={onToggleDot}
                  className={`h-9 rounded-xl border px-3 text-xs font-bold ${
                    selectedBeat?.dotted
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  付点 (.)
                </button>
                <button
                  onClick={onToggleRest}
                  className={`h-9 rounded-xl border px-3 text-xs font-bold ${
                    selectedBeat?.isRest
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  休符
                </button>
                <button
                  onClick={() => onChangeVoice(cursor.voiceIndex === 0 ? 1 : 0)}
                  className={`h-9 rounded-xl border px-3 text-xs font-bold ${
                    cursor.voiceIndex === 1
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-indigo-200 bg-indigo-50 text-indigo-700'
                  }`}
                >
                  現在: Voice {cursor.voiceIndex + 1} ({cursor.voiceIndex === 0 ? '上声' : 'ベース'})
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: 'hammerOn', label: 'H/P', active: Boolean(selectedNote?.hammerOn) },
                    { key: 'slideUp', label: 'Slide /', active: selectedNote?.slide === 'up' },
                    { key: 'bend', label: 'Bend ↑', active: Boolean(selectedNote?.bend) },
                    { key: 'dead', label: 'X Mute', active: Boolean(selectedNote?.dead) },
                    { key: 'harmonic', label: '<Harm>', active: Boolean(selectedNote?.harmonic) },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.key}
                    onClick={() => onToggleTech(t.key)}
                    className={`h-8 rounded-lg border px-2.5 text-xs font-semibold ${
                      t.active
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
                <button
                  onClick={() => onToggleBeatFlag('palmMute')}
                  className={`h-8 rounded-lg border px-2.5 text-xs font-semibold ${
                    selectedBeat?.palmMute
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  P.M.
                </button>
                <button
                  onClick={() => onToggleBeatFlag('letRing')}
                  className={`h-8 rounded-lg border px-2.5 text-xs font-semibold ${
                    selectedBeat?.letRing
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  Let Ring
                </button>
                <button
                  onClick={onInsertBeat}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700"
                >
                  <Plus className="h-3 w-3" />拍追加
                </button>
                <button
                  onClick={onAddMeasure}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 text-xs font-semibold text-indigo-700"
                >
                  <Plus className="h-3 w-3" />小節追加
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
