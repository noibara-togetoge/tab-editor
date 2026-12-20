import React from 'react';
import { X } from 'lucide-react';
import type { CursorPosition, Score, TimeSignature } from '../types/score';
import {
  getEffectiveTimeSignature,
  KEY_SIGNATURES,
  TUNING_PRESETS,
} from '../utils/musicTheory';

interface ScoreSettingsModalProps {
  score: Score;
  cursor: CursorPosition;
  reverbMix: number;
  measuresPerRow: number | undefined;
  onUpdateScore: (patch: Partial<Score>) => void;
  onUpdateMeasureMeta: (
    measureIndex: number,
    patch: { section?: string; doubleBarStart?: boolean; timeSignature?: TimeSignature },
  ) => void;
  onChangeReverbMix: (mix: number) => void;
  onChangeMeasuresPerRow: (n: number | undefined) => void;
  onClose: () => void;
}

const TIME_SIGS: TimeSignature[] = [
  { numerator: 4, denominator: 4 },
  { numerator: 3, denominator: 4 },
  { numerator: 6, denominator: 8 },
  { numerator: 2, denominator: 4 },
  { numerator: 5, denominator: 4 },
  { numerator: 7, denominator: 8 },
];

export const ScoreSettingsModal: React.FC<ScoreSettingsModalProps> = ({
  score,
  cursor,
  reverbMix,
  measuresPerRow,
  onUpdateScore,
  onUpdateMeasureMeta,
  onChangeReverbMix,
  onChangeMeasuresPerRow,
  onClose,
}) => {
  const currentMeasure = score.measures[cursor.measureIndex];
  const currentTs = getEffectiveTimeSignature(score.measures, cursor.measureIndex);

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-xs sm:p-5">
      <div className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">スコア・サウンド設定</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto p-5 text-sm">
          {/* Song Metadata */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase">曲の基本情報</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">タイトル</span>
                <input
                  type="text"
                  value={score.title}
                  onChange={(e) => onUpdateScore({ title: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-400 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">アーティスト / 作曲</span>
                <input
                  type="text"
                  value={score.artist}
                  onChange={(e) => onUpdateScore({ artist: e.target.value })}
                  placeholder="任意"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-400 focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">テンポ (BPM)</span>
                <input
                  type="number"
                  min={30}
                  max={280}
                  value={score.tempo}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (!Number.isNaN(v)) onUpdateScore({ tempo: Math.max(30, Math.min(280, v)) });
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs font-semibold text-slate-800 focus:border-indigo-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">カポ (Capo)</span>
                <select
                  value={score.capo}
                  onChange={(e) => onUpdateScore({ capo: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-400 focus:outline-none"
                >
                  <option value={0}>カポなし</option>
                  {Array.from({ length: 12 }).map((_, i) => (
                    <option key={i + 1} value={i + 1}>
                      Capo. fret {i + 1}
                    </option>
                  ))}
                </select>
              </label>

              <label className="col-span-2 block sm:col-span-1">
                <span className="mb-1 block text-xs font-semibold text-slate-700">調号 (Key)</span>
                <select
                  value={score.keySignature}
                  onChange={(e) => onUpdateScore({ keySignature: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-400 focus:outline-none"
                >
                  {KEY_SIGNATURES.map((k) => (
                    <option key={k.value} value={k.value}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700">チューニング</span>
              <select
                value={score.tuningName}
                onChange={(e) => {
                  const preset = TUNING_PRESETS.find((t) => t.name === e.target.value);
                  if (preset) {
                    onUpdateScore({ tuningName: preset.name, tuning: [...preset.strings] });
                  }
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-400 focus:outline-none"
              >
                {TUNING_PRESETS.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          </section>

          {/* Active Measure Settings */}
          {currentMeasure && (
            <section className="space-y-3 border-t border-slate-100 pt-4">
              <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                選択中の小節（第 {cursor.measureIndex + 1} 小節）
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">セクション見出し</span>
                  <input
                    type="text"
                    value={currentMeasure.section ?? ''}
                    onChange={(e) =>
                      onUpdateMeasureMeta(cursor.measureIndex, { section: e.target.value })
                    }
                    placeholder="Intro, A, サビ など"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-400 focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">拍子</span>
                  <select
                    value={`${currentTs.numerator}/${currentTs.denominator}`}
                    onChange={(e) => {
                      const [num, den] = e.target.value.split('/').map(Number);
                      onUpdateMeasureMeta(cursor.measureIndex, {
                        timeSignature: { numerator: num, denominator: den },
                      });
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-semibold text-slate-800 focus:border-indigo-400 focus:outline-none"
                  >
                    {TIME_SIGS.map((ts) => (
                      <option
                        key={`${ts.numerator}/${ts.denominator}`}
                        value={`${ts.numerator}/${ts.denominator}`}
                      >
                        {ts.numerator}/{ts.denominator}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(currentMeasure.doubleBarStart)}
                  onChange={(e) =>
                    onUpdateMeasureMeta(cursor.measureIndex, {
                      doubleBarStart: e.target.checked,
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                小節の先頭に複縦線（||）を表示する
              </label>
            </section>
          )}

          {/* Audio & Layout Preferences */}
          <section className="space-y-3 border-t border-slate-100 pt-4">
            <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase">表示・サウンド</h3>
            <div>
              <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
                <span>スタジオリバーブ（残響）</span>
                <span className="font-mono text-indigo-600">{Math.round(reverbMix * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.6}
                step={0.02}
                value={reverbMix}
                onChange={(e) => onChangeReverbMix(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">1段あたりの小節数</span>
              <div className="flex gap-1.5">
                {([undefined, 1, 2, 3, 4] as Array<number | undefined>).map((n) => (
                  <button
                    key={n ?? 'auto'}
                    onClick={() => onChangeMeasuresPerRow(n)}
                    className={`flex-1 rounded-xl border py-1.5 text-xs font-semibold transition ${
                      measuresPerRow === n
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {n === undefined ? '自動' : `${n}小節`}
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>

        <div className="flex justify-end border-t border-slate-100 bg-slate-50/70 px-5 py-3">
          <button
            onClick={onClose}
            className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            完了
          </button>
        </div>
      </div>
    </div>
  );
};
