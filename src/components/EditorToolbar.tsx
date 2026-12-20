import React from 'react';
import {
  Copy,
  Eraser,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Beat, CursorPosition, DurationValue, Measure, Note } from '../types/score';
import type { NoteTechniqueKey } from '../utils/scoreMutations';

interface EditorToolbarProps {
  cursor: CursorPosition;
  selectedBeat?: Beat;
  selectedNote?: Note;
  selectedMeasure?: Measure;
  measureCount: number;
  capo: number;
  tuningName: string;
  onChangeVoice: (v: 0 | 1) => void;
  onSetDuration: (d: DurationValue) => void;
  onToggleDot: () => void;
  onToggleTie: () => void;
  onToggleRest: () => void;
  onClearNote: () => void;
  onToggleTech: (tech: NoteTechniqueKey) => void;
  onToggleBeatFlag: (flag: 'palmMute' | 'letRing') => void;
  onEditChord: () => void;
  onEditSection: () => void;
  onToggleDoubleBar: () => void;
  onInsertBeat: () => void;
  onDeleteBeat: () => void;
  onAddMeasure: () => void;
  onDuplicateMeasure: () => void;
  onDeleteMeasure: () => void;
}

const DURATIONS: Array<{ value: DurationValue; label: string; symbol: string }> = [
  { value: 1, label: '全音符', symbol: '𝅝' },
  { value: 2, label: '2分音符', symbol: '𝅗𝅥' },
  { value: 4, label: '4分音符', symbol: '♩' },
  { value: 8, label: '8分音符', symbol: '♪' },
  { value: 16, label: '16分音符', symbol: '♬' },
  { value: 32, label: '32分音符', symbol: '32' },
];

export const EditorToolbar: React.FC<EditorToolbarProps> = ({
  cursor,
  selectedBeat,
  selectedNote,
  selectedMeasure,
  measureCount,
  capo,
  tuningName,
  onChangeVoice,
  onSetDuration,
  onToggleDot,
  onToggleTie,
  onToggleRest,
  onClearNote,
  onToggleTech,
  onToggleBeatFlag,
  onEditChord,
  onEditSection,
  onToggleDoubleBar,
  onInsertBeat,
  onDeleteBeat,
  onAddMeasure,
  onDuplicateMeasure,
  onDeleteMeasure,
}) => {
  const activeDur = selectedBeat?.duration ?? 4;

  const pillBtn = (active: boolean, extra = '') =>
    `inline-flex items-center justify-center rounded-lg px-2 py-1 text-xs font-semibold transition shrink-0 ${
      active
        ? 'bg-indigo-600 text-white shadow-xs'
        : 'text-slate-700 hover:bg-slate-100'
    } ${extra}`;

  return (
    <div className="no-print border-b border-slate-200/80 bg-slate-50/90 backdrop-blur-sm">
      <div className="no-scrollbar mx-auto flex max-w-[1440px] items-center gap-2 overflow-x-auto px-3 py-1.5 sm:px-5">
        {/* Voice 1 / Voice 2 Selector */}
        <div className="flex shrink-0 items-center rounded-xl border border-slate-200 bg-white p-0.5">
          <button
            onClick={() => onChangeVoice(0)}
            title="ボイス1: メロディ / 上声 (ショートカット: V)"
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
              cursor.voiceIndex === 0
                ? 'bg-indigo-600 text-white'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            V1 ↑
          </button>
          <button
            onClick={() => onChangeVoice(1)}
            title="ボイス2: ベース / 下声 (ショートカット: V)"
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
              cursor.voiceIndex === 1
                ? 'bg-emerald-600 text-white'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            V2 ↓
          </button>
        </div>

        <div className="h-5 w-px shrink-0 bg-slate-200" />

        {/* Note Durations + Dot + Tie + Rest */}
        <div className="flex shrink-0 items-center gap-0.5 rounded-xl border border-slate-200 bg-white p-0.5">
          {DURATIONS.map((d) => (
            <button
              key={d.value}
              onClick={() => onSetDuration(d.value)}
              title={d.label}
              className={pillBtn(activeDur === d.value, 'min-w-[28px] font-serif text-sm')}
            >
              {d.symbol}
            </button>
          ))}
          <button
            onClick={onToggleDot}
            title="付点 (ショートカット: .)"
            className={pillBtn(Boolean(selectedBeat?.dotted), 'min-w-[26px] font-mono text-base')}
          >
            .
          </button>
          <button
            onClick={onToggleTie}
            title="前の音とタイで繋ぐ (ショートカット: L)"
            className={pillBtn(Boolean(selectedNote?.tied), 'px-2')}
          >
            ⌒タイ
          </button>
          <button
            onClick={onToggleRest}
            title="休符にする (ショートカット: R)"
            className={pillBtn(Boolean(selectedBeat?.isRest), 'px-2')}
          >
            休符
          </button>
          <button
            onClick={onClearNote}
            title="音符を消去 (Backspace / Delete)"
            className="inline-flex shrink-0 items-center rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-600"
          >
            <Eraser className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="h-5 w-px shrink-0 bg-slate-200" />

        {/* Guitar Techniques */}
        <div className="flex shrink-0 items-center gap-0.5 rounded-xl border border-slate-200 bg-white p-0.5">
          <button
            onClick={() => onToggleTech('hammerOn')}
            title="ハンマリング / プリング (H/P)"
            className={pillBtn(Boolean(selectedNote?.hammerOn))}
          >
            H/P
          </button>
          <button
            onClick={() => onToggleTech('slideUp')}
            title="スライドアップ"
            className={pillBtn(selectedNote?.slide === 'up')}
          >
            /
          </button>
          <button
            onClick={() => onToggleTech('bend')}
            title="チョーキング / ベンド"
            className={pillBtn(Boolean(selectedNote?.bend))}
          >
            Bend
          </button>
          <button
            onClick={() => onToggleTech('dead')}
            title="ブラッシング / ミュート音 (X)"
            className={pillBtn(Boolean(selectedNote?.dead))}
          >
            X
          </button>
          <button
            onClick={() => onToggleTech('harmonic')}
            title="ハーモニクス"
            className={pillBtn(Boolean(selectedNote?.harmonic))}
          >
            &lt;H&gt;
          </button>
          <button
            onClick={() => onToggleBeatFlag('palmMute')}
            title="ブリッジミュート (P.M.)"
            className={pillBtn(Boolean(selectedBeat?.palmMute))}
          >
            P.M.
          </button>
          <button
            onClick={() => onToggleBeatFlag('letRing')}
            title="レットリング (音を伸ばす)"
            className={pillBtn(Boolean(selectedBeat?.letRing))}
          >
            Ring
          </button>
          <button
            onClick={onEditChord}
            title="コードネーム設定"
            className={pillBtn(Boolean(selectedBeat?.chordName))}
          >
            {selectedBeat?.chordName ? selectedBeat.chordName : 'Chord'}
          </button>
        </div>

        <div className="h-5 w-px shrink-0 bg-slate-200" />

        {/* Beat & Measure Actions */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            onClick={onInsertBeat}
            title="現在の後ろに拍を追加"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Plus className="h-3 w-3" />拍
          </button>
          <button
            onClick={onDeleteBeat}
            title="現在の拍を削除"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-600"
          >
            -拍
          </button>
          <button
            onClick={onAddMeasure}
            title="後ろに小節を追加"
            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <Plus className="h-3 w-3" />小節
          </button>
          <button
            onClick={onDuplicateMeasure}
            title="この小節を複製"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            <Copy className="h-3 w-3" />
          </button>
          <button
            onClick={onDeleteMeasure}
            disabled={measureCount <= 1}
            title="この小節を削除"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-35"
          >
            <Trash2 className="h-3 w-3" />
          </button>
          <button
            onClick={onEditSection}
            title="セクション見出し (Intro, A, サビなど)"
            className={pillBtn(Boolean(selectedMeasure?.section), 'border border-slate-200 bg-white')}
          >
            {selectedMeasure?.section ? `§ ${selectedMeasure.section}` : '§ 見出し'}
          </button>
          <button
            onClick={onToggleDoubleBar}
            title="複縦線 (||) の切替"
            className={pillBtn(Boolean(selectedMeasure?.doubleBarStart), 'border border-slate-200 bg-white')}
          >
            ||
          </button>
        </div>

        {/* Status Info Pill */}
        <div className="ml-auto hidden shrink-0 items-center gap-2 pl-2 text-[11px] font-medium text-slate-500 xl:flex">
          <span className="rounded-md bg-white px-2 py-0.5 ring-1 ring-slate-200">
            小節 {cursor.measureIndex + 1} / {cursor.stringNumber}弦
          </span>
          {capo > 0 && (
            <span className="rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-800 ring-1 ring-amber-200">
              Capo {capo}
            </span>
          )}
          <span className="rounded-md bg-white px-2 py-0.5 ring-1 ring-slate-200">
            {tuningName}
          </span>
        </div>
      </div>
    </div>
  );
};
