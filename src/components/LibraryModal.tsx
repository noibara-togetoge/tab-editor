import React, { useRef, useState } from 'react';
import {
  Copy,
  Database,
  Download,
  FilePlus2,
  Music2,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Score } from '../types/score';
import { exportAllBackupJson } from '../storage/scoreDb';
import { parseImportedScoreJson, triggerDownload } from '../exporters/exportManager';

interface LibraryModalProps {
  scores: Score[];
  activeScoreId: string;
  onSelectScore: (id: string) => void;
  onCreateScore: () => void;
  onDuplicateScore: (score: Score) => void;
  onDeleteScore: (id: string) => void;
  onImportScores: (scores: Score[]) => void;
  onClose: () => void;
}

export const LibraryModal: React.FC<LibraryModalProps> = ({
  scores,
  activeScoreId,
  onSelectScore,
  onCreateScore,
  onDuplicateScore,
  onDeleteScore,
  onImportScores,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = scores.filter((s) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      s.title.toLowerCase().includes(q) ||
      s.artist.toLowerCase().includes(q) ||
      s.tuningName.toLowerCase().includes(q)
    );
  });

  const handleBackupAll = async () => {
    const json = await exportAllBackupJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    triggerDownload(blob, `fretcraft-backup-${new Date().toISOString().slice(0, 10)}.json`);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedScoreJson(text);
      if (imported.length === 0) {
        setImportError('読み込めるスコアデータが見つかりませんでした。');
        return;
      }
      onImportScores(imported);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'ファイルの読み込みに失敗しました');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-xs sm:p-5">
      <div className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">保存済みスコアライブラリ</h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
              <Database className="h-3.5 w-3.5 text-emerald-600" />
              ブラウザ内 IndexedDB に自動保存されています（オフライン対応）
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Actions + Search */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <div className="relative min-w-[180px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="曲名・アーティスト・チューニングで検索..."
              className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pr-3 pl-9 text-xs text-slate-800 focus:border-indigo-400 focus:outline-none"
            />
          </div>
          <button
            onClick={() => {
              onCreateScore();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            新規作成
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5" />
            JSON読込
          </button>
          <button
            onClick={handleBackupAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            全曲バックアップ
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {importError && (
          <div className="border-b border-rose-200 bg-rose-50 px-5 py-2 text-xs font-medium text-rose-700">
            {importError}
          </div>
        )}

        {/* List */}
        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {filtered.map((s) => {
            const isActive = s.id === activeScoreId;
            return (
              <div
                key={s.id}
                onClick={() => {
                  onSelectScore(s.id);
                  onClose();
                }}
                className={`group flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 transition ${
                  isActive
                    ? 'border-indigo-400 bg-indigo-50/50 ring-1 ring-indigo-300'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      isActive
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Music2 className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-bold text-slate-900">
                        {s.title || '無題のスコア'}
                      </span>
                      {isActive && (
                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                          編集中
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500">
                      {s.artist && <span>{s.artist}</span>}
                      <span>♩={s.tempo}</span>
                      <span>{s.measures.length}小節</span>
                      <span>{s.tuningName}</span>
                      {s.capo > 0 && <span>Capo {s.capo}</span>}
                      <span>更新: {new Date(s.updatedAt).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                </div>

                <div
                  className="flex shrink-0 items-center gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={() => onDuplicateScore(s)}
                    title="複製"
                    className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (scores.length <= 1) return;
                      if (window.confirm(`「${s.title}」を削除しますか？`)) {
                        onDeleteScore(s.id);
                      }
                    }}
                    disabled={scores.length <= 1}
                    title="削除"
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="py-12 text-center text-sm text-slate-400">
              条件に一致するスコアがありません
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
