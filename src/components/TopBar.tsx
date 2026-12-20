import React from 'react';
import {
  CheckCircle2,
  Download,
  FolderOpen,
  Guitar,
  Loader2,
  Play,
  Redo2,
  Repeat,
  SlidersHorizontal,
  Square,
  Undo2,
  Volume2,
} from 'lucide-react';
import type { AudioEngineMode } from '../audio/guitarEngine';
import type { InstrumentId, Score } from '../types/score';
import { INSTRUMENT_PRESETS } from '../utils/musicTheory';

interface TopBarProps {
  score: Score;
  saveStatus: 'saved' | 'saving';
  isPlaying: boolean;
  loopEnabled: boolean;
  metronomeEnabled: boolean;
  audioMode: AudioEngineMode;
  audioLoading: boolean;
  canUndo: boolean;
  canRedo: boolean;
  showTouchDock: boolean;
  onUpdateTitle: (title: string) => void;
  onUpdateTempo: (tempo: number) => void;
  onUpdateInstrument: (instrument: InstrumentId) => void;
  onTogglePlay: () => void;
  onStop: () => void;
  onToggleLoop: () => void;
  onToggleMetronome: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleTouchDock: () => void;
  onOpenLibrary: () => void;
  onOpenSettings: () => void;
  onOpenExport: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  score,
  saveStatus,
  isPlaying,
  loopEnabled,
  metronomeEnabled,
  audioMode,
  audioLoading,
  canUndo,
  canRedo,
  showTouchDock,
  onUpdateTitle,
  onUpdateTempo,
  onUpdateInstrument,
  onTogglePlay,
  onStop,
  onToggleLoop,
  onToggleMetronome,
  onUndo,
  onRedo,
  onToggleTouchDock,
  onOpenLibrary,
  onOpenSettings,
  onOpenExport,
}) => {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-5">
        {/* Left: Brand + Library + Inline Song Title */}
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <button
            onClick={onOpenLibrary}
            title="曲ライブラリを開く"
            className="flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
              <Guitar className="h-3.5 w-3.5" />
            </span>
            <span className="hidden text-sm font-bold tracking-tight sm:inline">FretCraft</span>
            <FolderOpen className="h-3.5 w-3.5 text-slate-400" />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={score.title}
                onChange={(e) => onUpdateTitle(e.target.value)}
                placeholder="曲名を入力..."
                className="w-full max-w-[240px] truncate rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-semibold text-slate-900 transition hover:border-slate-200 focus:border-indigo-400 focus:bg-white focus:outline-none sm:text-base"
              />
              <span
                className={`hidden shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium md:inline-flex ${
                  saveStatus === 'saved'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-700'
                }`}
              >
                {saveStatus === 'saved' ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" />
                    保存済み
                  </>
                ) : (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" />
                    保存中
                  </>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Center: Playback Transport & Guitar Tone Selector */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50/90 p-1">
            <button
              onClick={onTogglePlay}
              title={isPlaying ? '一時停止 (Space)' : '再生 (Space)'}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:px-3.5 ${
                isPlaying
                  ? 'bg-rose-600 text-white shadow-xs hover:bg-rose-700'
                  : 'bg-indigo-600 text-white shadow-xs hover:bg-indigo-700'
              }`}
            >
              {isPlaying ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span className="hidden sm:inline">停止</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span className="hidden sm:inline">再生</span>
                </>
              )}
            </button>

            <button
              onClick={onStop}
              title="先頭へ戻る"
              className="ml-0.5 rounded-lg p-1.5 text-slate-500 transition hover:bg-white hover:text-slate-800"
            >
              <Square className="h-3.5 w-3.5" />
            </button>

            <button
              onClick={onToggleLoop}
              title="ループ再生"
              className={`rounded-lg p-1.5 transition ${
                loopEnabled
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'text-slate-500 hover:bg-white hover:text-slate-800'
              }`}
            >
              <Repeat className="h-3.5 w-3.5" />
            </button>

            <button
              onClick={onToggleMetronome}
              title="メトロノーム"
              className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                metronomeEnabled
                  ? 'bg-amber-100 text-amber-800'
                  : 'text-slate-500 hover:bg-white hover:text-slate-800'
              }`}
            >
              CLICK
            </button>
          </div>

          {/* BPM Quick Control */}
          <div className="hidden items-center rounded-xl border border-slate-200 bg-white px-2 py-1 lg:flex">
            <span className="mr-1.5 text-[11px] font-semibold text-slate-400">♩=</span>
            <button
              onClick={() => onUpdateTempo(Math.max(30, score.tempo - 4))}
              className="flex h-5 w-5 items-center justify-center rounded text-slate-500 hover:bg-slate-100"
            >
              -
            </button>
            <input
              type="number"
              min={30}
              max={280}
              value={score.tempo}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (!Number.isNaN(v) && v >= 30 && v <= 280) onUpdateTempo(v);
              }}
              className="w-10 text-center font-mono text-xs font-semibold text-slate-800 focus:outline-none"
            />
            <button
              onClick={() => onUpdateTempo(Math.min(280, score.tempo + 4))}
              className="flex h-5 w-5 items-center justify-center rounded text-slate-500 hover:bg-slate-100"
            >
              +
            </button>
          </div>

          {/* Instrument Tone Selector */}
          <div className="relative flex items-center rounded-xl border border-slate-200 bg-white px-2 py-1">
            {audioLoading ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 shrink-0 animate-spin text-indigo-500" />
            ) : (
              <Volume2
                className={`mr-1.5 h-3.5 w-3.5 shrink-0 ${
                  audioMode === 'soundfont' ? 'text-emerald-600' : 'text-indigo-500'
                }`}
              />
            )}
            <select
              value={score.instrument}
              onChange={(e) => onUpdateInstrument(e.target.value as InstrumentId)}
              aria-label="再生音色"
              className="max-w-[126px] cursor-pointer bg-transparent pr-1 text-xs font-medium text-slate-800 focus:outline-none sm:max-w-[175px]"
            >
              {INSTRUMENT_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.shortName}
                </option>
              ))}
            </select>
            <span
              title={
                audioMode === 'soundfont'
                  ? 'リアルサンプリング音源 (SoundFont) で再生中'
                  : '物理モデリングギター音源で再生中'
              }
              className={`ml-1 hidden rounded px-1 py-0.5 text-[9px] font-bold uppercase sm:inline ${
                audioMode === 'soundfont'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              {audioMode === 'soundfont' ? 'HD' : 'SYN'}
            </span>
          </div>
        </div>

        {/* Right: Undo/Redo, Pad Toggle, Settings, Export */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          <div className="hidden items-center rounded-lg border border-slate-200 bg-white p-0.5 sm:flex">
            <button
              onClick={onUndo}
              disabled={!canUndo}
              title="元に戻す (Ctrl+Z)"
              className="rounded-md p-1.5 text-slate-600 transition hover:bg-slate-100 disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={onRedo}
              disabled={!canRedo}
              title="やり直す (Ctrl+Y)"
              className="rounded-md p-1.5 text-slate-600 transition hover:bg-slate-100 disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            onClick={onToggleTouchDock}
            title="フレット入力パッドの表示/非表示"
            className={`hidden rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition md:inline-flex md:items-center md:gap-1 ${
              showTouchDock
                ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            フレットパッド
          </button>

          <button
            onClick={onOpenSettings}
            title="曲の設定 (カポ・チューニング・拍子・セクション)"
            className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">設定</span>
          </button>

          <button
            onClick={onOpenExport}
            className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>書き出し</span>
          </button>
        </div>
      </div>
    </header>
  );
};
