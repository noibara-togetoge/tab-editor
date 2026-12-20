import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FileAudio,
  FileCode2,
  FileImage,
  FileJson,
  FileMusic,
  FileText,
  Loader2,
  Printer,
  X,
} from 'lucide-react';
import type { Score } from '../types/score';
import { exportScoreToAsciiTab } from '../exporters/asciiTabExporter';
import {
  downloadAsciiTab,
  downloadMidi,
  downloadMusicXml,
  downloadPng,
  downloadProjectJson,
  downloadSvg,
  downloadWavAudio,
} from '../exporters/exportManager';

interface ExportModalProps {
  score: Score;
  getPrintSvgElement: () => SVGSVGElement | null;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  score,
  getPrintSvgElement,
  onClose,
}) => {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [doneKey, setDoneKey] = useState<string | null>(null);
  const [showAsciiPreview, setShowAsciiPreview] = useState(false);
  const [copiedAscii, setCopiedAscii] = useState(false);

  const asciiText = useMemo(
    () => (showAsciiPreview ? exportScoreToAsciiTab(score) : ''),
    [score, showAsciiPreview],
  );

  const markDone = (key: string) => {
    setDoneKey(key);
    setTimeout(() => setDoneKey((prev) => (prev === key ? null : prev)), 2000);
  };

  const handleRun = async (key: string, fn: () => void | Promise<void>) => {
    try {
      setBusyKey(key);
      await fn();
      markDone(key);
    } finally {
      setBusyKey(null);
    }
  };

  const handleCopyAscii = async () => {
    await navigator.clipboard.writeText(exportScoreToAsciiTab(score));
    setCopiedAscii(true);
    setTimeout(() => setCopiedAscii(false), 1800);
  };

  const cards = [
    {
      key: 'musicxml',
      title: 'MusicXML (.musicxml)',
      desc: 'Guitar Pro・MuseScore・Finale・Flat.io で開ける標準楽譜形式',
      icon: FileMusic,
      accent: 'text-indigo-600 bg-indigo-50',
      action: () => downloadMusicXml(score),
    },
    {
      key: 'midi',
      title: 'MIDI (.mid)',
      desc: 'Logic・Ableton・Cubase・GarageBand 等のDAW用データ',
      icon: FileCode2,
      accent: 'text-violet-600 bg-violet-50',
      action: () => downloadMidi(score),
    },
    {
      key: 'wav',
      title: 'WAV オーディオ (.wav)',
      desc: '選択中のギター音色・リバーブ付きで高音質オーディオ書き出し',
      icon: FileAudio,
      accent: 'text-emerald-600 bg-emerald-50',
      action: () => downloadWavAudio(score),
    },
    {
      key: 'pdf',
      title: 'PDF保存 / 印刷',
      desc: 'UIを省いた美しい印刷専用レイアウトでPDF出力・プリント',
      icon: Printer,
      accent: 'text-rose-600 bg-rose-50',
      action: () => {
        onClose();
        setTimeout(() => window.print(), 180);
      },
    },
    {
      key: 'png',
      title: 'PNG 画像 (.png)',
      desc: '高解像度 (2x Retina) の楽譜画像として保存',
      icon: FileImage,
      accent: 'text-sky-600 bg-sky-50',
      action: async () => {
        const el = getPrintSvgElement();
        if (el) await downloadPng(el, score.title, 2);
      },
    },
    {
      key: 'svg',
      title: 'SVG ベクター (.svg)',
      desc: 'どれだけ拡大しても鮮明なベクター画像データ',
      icon: FileImage,
      accent: 'text-cyan-600 bg-cyan-50',
      action: () => {
        const el = getPrintSvgElement();
        if (el) downloadSvg(el, score.title);
      },
    },
    {
      key: 'ascii',
      title: 'ASCII タブ譜 (.txt)',
      desc: 'SNS・Discord・ブログ等でそのまま貼れるテキストTAB',
      icon: FileText,
      accent: 'text-amber-600 bg-amber-50',
      action: () => downloadAsciiTab(score),
    },
    {
      key: 'json',
      title: 'プロジェクト保存 (.json)',
      desc: '完全可逆のバックアップ・別端末への共有ファイル',
      icon: FileJson,
      accent: 'text-slate-700 bg-slate-100',
      action: () => downloadProjectJson(score),
    },
  ];

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-xs sm:p-5">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">スコアを書き出し (Export)</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              「{score.title || '無題のスコア'}」を希望のフォーマットでダウンロードできます
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {cards.map((card) => {
              const Icon = card.icon;
              const isBusy = busyKey === card.key;
              const isDone = doneKey === card.key;
              return (
                <button
                  key={card.key}
                  disabled={busyKey !== null}
                  onClick={() => handleRun(card.key, card.action)}
                  className="group flex items-start gap-3.5 rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-indigo-300 hover:bg-indigo-50/30 hover:shadow-xs disabled:opacity-60"
                >
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${card.accent}`}>
                    {isBusy ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : isDone ? (
                      <Check className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <Icon className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-slate-900 group-hover:text-indigo-700">
                      {card.title}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                      {card.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Interactive ASCII TAB Preview & One-Click Copy */}
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <button
                onClick={() => setShowAsciiPreview((v) => !v)}
                className="text-xs font-bold text-slate-700 hover:text-indigo-700"
              >
                {showAsciiPreview ? '▼ ASCIIタブ譜プレビューを隠す' : '▶ ASCIIタブ譜をプレビュー / コピー'}
              </button>
              <button
                onClick={handleCopyAscii}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                {copiedAscii ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    コピー済み
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    テキストをコピー
                  </>
                )}
              </button>
            </div>
            {showAsciiPreview && (
              <pre className="mt-3 max-h-56 overflow-auto rounded-xl border border-slate-200 bg-slate-900 p-3 font-mono text-[11px] leading-relaxed text-emerald-300">
                {asciiText}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
