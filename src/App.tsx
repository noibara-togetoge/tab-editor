import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Plus, Sparkles } from 'lucide-react';
import { guitarEngine, type AudioEngineMode } from './audio/guitarEngine';
import { EditorToolbar } from './components/EditorToolbar';
import { ExportModal } from './components/ExportModal';
import { LibraryModal } from './components/LibraryModal';
import { MobileInputDock } from './components/MobileInputDock';
import { ScoreSettingsModal } from './components/ScoreSettingsModal';
import { TopBar } from './components/TopBar';
import { ScoreSvg, type PlaybackVisualCursor } from './engraver/ScoreSvg';
import {
  deleteScore as dbDeleteScore,
  getLastActiveScoreId,
  listScores,
  saveScore as dbSaveScore,
  setLastActiveScoreId,
} from './storage/scoreDb';
import type { CursorPosition, DurationValue, InstrumentId, Score } from './types/score';
import {
  createNewScore,
  getSoundingMidi,
  uid,
} from './utils/musicTheory';
import {
  addMeasureAfter,
  clearNoteAtCursor,
  deleteBeatAt,
  deleteMeasureAt,
  duplicateMeasureAt,
  ensureVoiceReady,
  getSelectedBeat,
  getSelectedNote,
  insertBeatAfter,
  setBeatChordName,
  setBeatDuration,
  setFretAtCursor,
  toggleBeatDotted,
  toggleBeatFlag,
  toggleBeatRest,
  toggleNoteTechnique,
  toggleNoteTied,
  updateMeasureMeta,
  type NoteTechniqueKey,
} from './utils/scoreMutations';

const DURATION_ORDER: DurationValue[] = [1, 2, 4, 8, 16, 32];

export function App() {
  const [scores, setScores] = useState<Score[]>([]);
  const [activeScoreId, setActiveScoreId] = useState<string>('');
  const [loadingDb, setLoadingDb] = useState(true);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');

  // Undo / Redo history per editing session
  const [undoStack, setUndoStack] = useState<Score[]>([]);
  const [redoStack, setRedoStack] = useState<Score[]>([]);

  // Active editor cursor
  const [cursor, setCursor] = useState<CursorPosition>({
    measureIndex: 0,
    voiceIndex: 0,
    beatIndex: 0,
    stringNumber: 1,
  });

  // Playback state
  const [playback, setPlayback] = useState<PlaybackVisualCursor>({
    isPlaying: false,
    measureIndex: 0,
    beatProgress: 0,
  });
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [metronomeEnabled, setMetronomeEnabled] = useState(false);
  const [reverbMix, setReverbMix] = useState(0.24);
  const [audioMode, setAudioMode] = useState<AudioEngineMode>('physical');
  const [audioLoading, setAudioLoading] = useState(false);

  // UI modals & layout preferences
  const [showLibrary, setShowLibrary] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [measuresPerRow, setMeasuresPerRow] = useState<number | undefined>(undefined);
  const [showTouchDock, setShowTouchDock] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 960 : false,
  );

  // Quick text input dialog (Section name / Chord name)
  const [textModal, setTextModal] = useState<{
    title: string;
    placeholder: string;
    value: string;
    onSubmit: (val: string) => void;
  } | null>(null);

  // Responsive canvas width
  const sheetContainerRef = useRef<HTMLDivElement | null>(null);
  const printSvgRef = useRef<SVGSVGElement | null>(null);
  const [sheetWidth, setSheetWidth] = useState<number>(1020);

  // Multi-digit fret entry tracker (e.g. typing 1 then 0 -> 10)
  const lastDigitRef = useRef<{
    digit: number;
    time: number;
    cursorKey: string;
  } | null>(null);

  // Active score object
  const activeScore = useMemo(
    () => scores.find((s) => s.id === activeScoreId) ?? scores[0] ?? null,
    [scores, activeScoreId],
  );

  // Load persisted scores from IndexedDB on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      const loaded = await listScores();
      if (!mounted) return;
      setScores(loaded);
      const lastId = getLastActiveScoreId();
      const target = loaded.find((s) => s.id === lastId) ?? loaded[0];
      if (target) {
        setActiveScoreId(target.id);
        setCursor({
          measureIndex: 0,
          voiceIndex: 0,
          beatIndex: 0,
          stringNumber: 1,
        });
      }
      setLoadingDb(false);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Wire audio engine callbacks
  useEffect(() => {
    guitarEngine.setCallbacks({
      onStateUpdate: (st) => {
        setPlayback({
          isPlaying: st.isPlaying,
          measureIndex: st.activeMeasureIndex,
          beatProgress: st.activeBeatProgress,
        });
      },
      onModeChange: (mode, isLoading) => {
        setAudioMode(mode);
        setAudioLoading(isLoading);
      },
    });
    return () => {
      guitarEngine.stopPlayback(false);
    };
  }, []);

  // Responsive ResizeObserver for SVG paper width
  useEffect(() => {
    const el = sheetContainerRef.current;
    if (!el) return;
    const updateWidth = () => {
      const w = Math.floor(el.clientWidth);
      if (w > 280) setSheetWidth(Math.min(1160, w));
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [loadingDb]);

  // Debounced auto-save to IndexedDB whenever activeScore changes
  const saveTimerRef = useRef<number | null>(null);
  const persistScore = useCallback((nextScore: Score) => {
    setSaveStatus('saving');
    if (saveTimerRef.current !== null) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      await dbSaveScore(nextScore);
      setSaveStatus('saved');
    }, 320);
  }, []);

  // Core state updater with Undo history + IndexedDB persistence
  const commitScore = useCallback(
    (updater: (prev: Score) => Score, recordUndo = true) => {
      if (!activeScore) return;
      const updated: Score = { ...updater(activeScore), updatedAt: Date.now() };
      if (updated === activeScore) return;

      if (recordUndo) {
        setUndoStack((prev) => [...prev.slice(-59), activeScore]);
        setRedoStack([]);
      }

      setScores((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      persistScore(updated);
    },
    [activeScore, persistScore],
  );

  const handleUndo = useCallback(() => {
    if (!activeScore || undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev.slice(-59), activeScore]);
    setScores((prev) => prev.map((s) => (s.id === previous.id ? previous : s)));
    persistScore(previous);
  }, [activeScore, undoStack, persistScore]);

  const handleRedo = useCallback(() => {
    if (!activeScore || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev.slice(-59), activeScore]);
    setScores((prev) => prev.map((s) => (s.id === next.id ? next : s)));
    persistScore(next);
  }, [activeScore, redoStack, persistScore]);

  // Cursor navigation helper
  const moveCursor = useCallback(
    (dir: 'left' | 'right' | 'up' | 'down') => {
      if (!activeScore) return;
      lastDigitRef.current = null;

      setCursor((prev) => {
        if (dir === 'up') {
          return { ...prev, stringNumber: Math.max(1, prev.stringNumber - 1) };
        }
        if (dir === 'down') {
          return { ...prev, stringNumber: Math.min(6, prev.stringNumber + 1) };
        }

        const curBeats =
          activeScore.measures[prev.measureIndex]?.voices[prev.voiceIndex]?.beats ?? [];

        if (dir === 'right') {
          if (prev.beatIndex + 1 < curBeats.length) {
            return { ...prev, beatIndex: prev.beatIndex + 1 };
          }
          if (prev.measureIndex + 1 < activeScore.measures.length) {
            const nextM = prev.measureIndex + 1;
            // Ensure target voice is initialized if stepping in Voice 2
            if (prev.voiceIndex === 1 && activeScore.measures[nextM].voices[1].beats.length === 0) {
              commitScore((s) => ensureVoiceReady(s, nextM, 1), false);
            }
            return { ...prev, measureIndex: nextM, beatIndex: 0 };
          }
          return prev;
        }

        // left
        if (prev.beatIndex > 0) {
          return { ...prev, beatIndex: prev.beatIndex - 1 };
        }
        if (prev.measureIndex > 0) {
          const prevM = prev.measureIndex - 1;
          const prevBeats = activeScore.measures[prevM]?.voices[prev.voiceIndex]?.beats ?? [];
          return {
            ...prev,
            measureIndex: prevM,
            beatIndex: Math.max(0, prevBeats.length - 1),
          };
        }
        return prev;
      });
    },
    [activeScore, commitScore],
  );

  // Input fret at current cursor (with preview guitar audio!)
  const handleInputFret = useCallback(
    (fret: number, autoAdvance = false) => {
      if (!activeScore) return;
      commitScore((s) => setFretAtCursor(s, cursor, fret));
      const sounding = getSoundingMidi(
        activeScore.tuning,
        activeScore.capo,
        cursor.stringNumber,
        fret,
      );
      guitarEngine.previewNote(sounding, activeScore.instrument, cursor.stringNumber);
      if (autoAdvance) {
        setTimeout(() => moveCursor('right'), 30);
      }
    },
    [activeScore, cursor, commitScore, moveCursor],
  );

  // Input specific string & fret from visual fretboard touch
  const handleInputStringAndFret = useCallback(
    (stringNumber: number, fret: number) => {
      if (!activeScore) return;
      const targetCursor: CursorPosition = { ...cursor, stringNumber };
      setCursor(targetCursor);
      commitScore((s) => setFretAtCursor(s, targetCursor, fret));
      const sounding = getSoundingMidi(activeScore.tuning, activeScore.capo, stringNumber, fret);
      guitarEngine.previewNote(sounding, activeScore.instrument, stringNumber);
    },
    [activeScore, cursor, commitScore],
  );

  const handleChangeVoice = useCallback(
    (voiceIndex: 0 | 1) => {
      if (!activeScore) return;
      const curM = activeScore.measures[cursor.measureIndex];
      if (curM && curM.voices[voiceIndex].beats.length === 0) {
        commitScore((s) => ensureVoiceReady(s, cursor.measureIndex, voiceIndex), false);
      }
      setCursor((prev) => {
        const len = activeScore.measures[prev.measureIndex]?.voices[voiceIndex]?.beats.length || 1;
        return {
          ...prev,
          voiceIndex,
          beatIndex: Math.min(prev.beatIndex, Math.max(0, len - 1)),
          stringNumber: voiceIndex === 1 ? 6 : Math.min(prev.stringNumber, 3),
        };
      });
    },
    [activeScore, cursor.measureIndex, commitScore],
  );

  // Transport controls
  const handleTogglePlay = useCallback(() => {
    if (!activeScore) return;
    if (playback.isPlaying) {
      guitarEngine.stopPlayback(true);
    } else {
      guitarEngine.startPlayback(activeScore, cursor.measureIndex);
    }
  }, [activeScore, playback.isPlaying, cursor.measureIndex]);

  const handleStop = useCallback(() => {
    guitarEngine.stopPlayback(true);
    setCursor((prev) => ({ ...prev, measureIndex: 0, beatIndex: 0 }));
  }, []);

  // PC Keyboard Shortcuts (Guitar Pro style fast editing!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!activeScore) return;
      if (showLibrary || showSettings || showExport || textModal) return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      // Undo / Redo
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // Space: Play/Stop
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
        return;
      }

      // Arrow navigation
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        moveCursor('left');
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        moveCursor('right');
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        moveCursor('up');
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        moveCursor('down');
        return;
      }

      // Tab / Shift+Tab: jump measures
      if (e.key === 'Tab') {
        e.preventDefault();
        setCursor((prev) => {
          const nextM = e.shiftKey
            ? Math.max(0, prev.measureIndex - 1)
            : Math.min(activeScore.measures.length - 1, prev.measureIndex + 1);
          return { ...prev, measureIndex: nextM, beatIndex: 0 };
        });
        return;
      }

      // Digits 0-9 with smart 2-digit fret combination (e.g. 1 + 0 -> 10, 1 + 2 -> 12)
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        const digit = Number(e.key);
        const now = Date.now();
        const cursorKey = `${cursor.measureIndex}_${cursor.voiceIndex}_${cursor.beatIndex}_${cursor.stringNumber}`;
        const prev = lastDigitRef.current;

        let finalFret = digit;
        if (
          prev &&
          prev.cursorKey === cursorKey &&
          now - prev.time < 680 &&
          prev.digit >= 1 &&
          prev.digit <= 2
        ) {
          const combined = prev.digit * 10 + digit;
          if (combined <= 24) {
            finalFret = combined;
            lastDigitRef.current = null;
          } else {
            lastDigitRef.current = { digit, time: now, cursorKey };
          }
        } else {
          lastDigitRef.current = { digit, time: now, cursorKey };
        }

        handleInputFret(finalFret, false);
        return;
      }

      // Clear / Delete note
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        lastDigitRef.current = null;
        commitScore((s) => clearNoteAtCursor(s, cursor));
        return;
      }

      // Dotted toggle
      if (e.key === '.') {
        e.preventDefault();
        commitScore((s) => toggleBeatDotted(s, cursor));
        return;
      }

      // Tie toggle
      if (e.key.toLowerCase() === 'l') {
        e.preventDefault();
        commitScore((s) => toggleNoteTied(s, cursor));
        return;
      }

      // Rest toggle
      if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        commitScore((s) => toggleBeatRest(s, cursor));
        return;
      }

      // Switch Voice 1 / Voice 2
      if (e.key.toLowerCase() === 'v') {
        e.preventDefault();
        handleChangeVoice(cursor.voiceIndex === 0 ? 1 : 0);
        return;
      }

      // + / - to step duration shorter / longer
      if (e.key === '+' || e.key === '=' || e.key === '-') {
        e.preventDefault();
        const curBeat = getSelectedBeat(activeScore, cursor);
        const idx = DURATION_ORDER.indexOf(curBeat?.duration ?? 4);
        const nextIdx =
          e.key === '-'
            ? Math.max(0, idx - 1)
            : Math.min(DURATION_ORDER.length - 1, idx + 1);
        commitScore((s) => setBeatDuration(s, cursor, DURATION_ORDER[nextIdx]));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeScore,
    cursor,
    showLibrary,
    showSettings,
    showExport,
    textModal,
    handleUndo,
    handleRedo,
    handleTogglePlay,
    moveCursor,
    handleInputFret,
    handleChangeVoice,
    commitScore,
  ]);

  // Library management handlers
  const handleSelectScore = (id: string) => {
    guitarEngine.stopPlayback(true);
    setActiveScoreId(id);
    setLastActiveScoreId(id);
    setUndoStack([]);
    setRedoStack([]);
    setCursor({
      measureIndex: 0,
      voiceIndex: 0,
      beatIndex: 0,
      stringNumber: 1,
    });
  };

  const handleCreateScore = async () => {
    guitarEngine.stopPlayback(true);
    const fresh = createNewScore(`新しいタブ譜 ${scores.length + 1}`);
    await dbSaveScore(fresh);
    setScores((prev) => [fresh, ...prev]);
    setActiveScoreId(fresh.id);
    setLastActiveScoreId(fresh.id);
    setUndoStack([]);
    setRedoStack([]);
    setCursor({ measureIndex: 0, voiceIndex: 0, beatIndex: 0, stringNumber: 1 });
  };

  const handleDuplicateScore = async (source: Score) => {
    const copy: Score = {
      ...structuredClone(source),
      id: uid('score'),
      title: `${source.title} (コピー)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await dbSaveScore(copy);
    setScores((prev) => [copy, ...prev]);
  };

  const handleDeleteScore = async (id: string) => {
    await dbDeleteScore(id);
    const remaining = scores.filter((s) => s.id !== id);
    setScores(remaining);
    if (activeScoreId === id && remaining[0]) {
      handleSelectScore(remaining[0].id);
    }
  };

  const handleImportScores = async (imported: Score[]) => {
    const normalized = imported.map((s) => ({
      ...s,
      id: uid('score'),
      updatedAt: Date.now(),
    }));
    for (const s of normalized) {
      await dbSaveScore(s);
    }
    setScores((prev) => [...normalized, ...prev]);
    if (normalized[0]) {
      handleSelectScore(normalized[0].id);
    }
  };

  if (loadingDb || !activeScore) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
        スコアを読み込み中...
      </div>
    );
  }

  const selectedBeat = getSelectedBeat(activeScore, cursor);
  const selectedNote = getSelectedNote(activeScore, cursor);
  const selectedMeasure = activeScore.measures[cursor.measureIndex];

  return (
    <div className="min-h-screen bg-[#f2f3f7] text-slate-900">
      {/* Top Studio Header */}
      <TopBar
        score={activeScore}
        saveStatus={saveStatus}
        isPlaying={playback.isPlaying}
        loopEnabled={loopEnabled}
        metronomeEnabled={metronomeEnabled}
        audioMode={audioMode}
        audioLoading={audioLoading}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        showTouchDock={showTouchDock}
        onUpdateTitle={(title) => commitScore((s) => ({ ...s, title }), false)}
        onUpdateTempo={(tempo) => commitScore((s) => ({ ...s, tempo }))}
        onUpdateInstrument={(instrument: InstrumentId) => {
          commitScore((s) => ({ ...s, instrument }));
          void guitarEngine.preloadInstrument(instrument);
        }}
        onTogglePlay={handleTogglePlay}
        onStop={handleStop}
        onToggleLoop={() => {
          const next = !loopEnabled;
          setLoopEnabled(next);
          guitarEngine.setLoop(next);
        }}
        onToggleMetronome={() => {
          const next = !metronomeEnabled;
          setMetronomeEnabled(next);
          guitarEngine.setMetronome(next);
        }}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onToggleTouchDock={() => setShowTouchDock((v) => !v)}
        onOpenLibrary={() => setShowLibrary(true)}
        onOpenSettings={() => setShowSettings(true)}
        onOpenExport={() => setShowExport(true)}
      />

      {/* Notation & TAB Quick Toolbar */}
      <EditorToolbar
        cursor={cursor}
        selectedBeat={selectedBeat}
        selectedNote={selectedNote}
        selectedMeasure={selectedMeasure}
        measureCount={activeScore.measures.length}
        capo={activeScore.capo}
        tuningName={activeScore.tuningName}
        onChangeVoice={handleChangeVoice}
        onSetDuration={(d) => commitScore((s) => setBeatDuration(s, cursor, d))}
        onToggleDot={() => commitScore((s) => toggleBeatDotted(s, cursor))}
        onToggleTie={() => commitScore((s) => toggleNoteTied(s, cursor))}
        onToggleRest={() => commitScore((s) => toggleBeatRest(s, cursor))}
        onClearNote={() => commitScore((s) => clearNoteAtCursor(s, cursor))}
        onToggleTech={(tech: NoteTechniqueKey) =>
          commitScore((s) => toggleNoteTechnique(s, cursor, tech))
        }
        onToggleBeatFlag={(flag) => commitScore((s) => toggleBeatFlag(s, cursor, flag))}
        onEditChord={() => {
          setTextModal({
            title: 'コードネームを設定',
            placeholder: '例: Em9, Cmaj7, Dadd9（空欄で解除）',
            value: selectedBeat?.chordName ?? '',
            onSubmit: (val) => commitScore((s) => setBeatChordName(s, cursor, val)),
          });
        }}
        onEditSection={() => {
          setTextModal({
            title: `第${cursor.measureIndex + 1}小節のセクション見出し`,
            placeholder: '例: Intro, Verse, Chorus, A, サビ（空欄で解除）',
            value: selectedMeasure?.section ?? '',
            onSubmit: (val) =>
              commitScore((s) => updateMeasureMeta(s, cursor.measureIndex, { section: val })),
          });
        }}
        onToggleDoubleBar={() =>
          commitScore((s) =>
            updateMeasureMeta(s, cursor.measureIndex, {
              doubleBarStart: !selectedMeasure?.doubleBarStart,
            }),
          )
        }
        onInsertBeat={() => {
          const res = insertBeatAfter(activeScore, cursor);
          commitScore(() => res.score);
          setCursor(res.nextCursor);
        }}
        onDeleteBeat={() => {
          const res = deleteBeatAt(activeScore, cursor);
          commitScore(() => res.score);
          setCursor(res.nextCursor);
        }}
        onAddMeasure={() => {
          const res = addMeasureAfter(activeScore, cursor.measureIndex);
          commitScore(() => res.score);
          setCursor({
            measureIndex: res.newMeasureIndex,
            voiceIndex: 0,
            beatIndex: 0,
            stringNumber: cursor.stringNumber,
          });
        }}
        onDuplicateMeasure={() => {
          const res = duplicateMeasureAt(activeScore, cursor.measureIndex);
          commitScore(() => res.score);
          setCursor({
            measureIndex: res.newMeasureIndex,
            voiceIndex: cursor.voiceIndex,
            beatIndex: 0,
            stringNumber: cursor.stringNumber,
          });
        }}
        onDeleteMeasure={() => {
          const res = deleteMeasureAt(activeScore, cursor.measureIndex);
          commitScore(() => res.score);
          setCursor({
            measureIndex: res.nextMeasureIndex,
            voiceIndex: 0,
            beatIndex: 0,
            stringNumber: cursor.stringNumber,
          });
        }}
      />

      {/* Main Sheet Music Paper Workspace */}
      <main
        className={`no-print mx-auto max-w-[1200px] px-2 pt-4 sm:px-5 sm:pt-6 ${
          showTouchDock ? 'pb-60' : 'pb-16'
        }`}
      >
        {/* Subtle Paper Header Strip */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 font-medium text-slate-700 shadow-2xs ring-1 ring-slate-200/80">
              <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
              {activeScore.artist ? `${activeScore.title} — ${activeScore.artist}` : activeScore.title}
            </span>
            <span className="hidden text-slate-400 sm:inline">
              ♩= {activeScore.tempo} · {activeScore.tuningName}
              {activeScore.capo > 0 ? ` · Capo ${activeScore.capo}` : ''}
            </span>
          </div>

          <div className="hidden items-center gap-1.5 text-[11px] text-slate-500 lg:flex">
            <Keyboard className="h-3.5 w-3.5 text-slate-400" />
            <span>
              <kbd className="rounded bg-white px-1 py-0.5 font-mono text-[10px] ring-1 ring-slate-200">0-9</kbd> フレット
              {' · '}
              <kbd className="rounded bg-white px-1 py-0.5 font-mono text-[10px] ring-1 ring-slate-200">←→↑↓</kbd> 移動
              {' · '}
              <kbd className="rounded bg-white px-1 py-0.5 font-mono text-[10px] ring-1 ring-slate-200">L</kbd> タイ
              {' · '}
              <kbd className="rounded bg-white px-1 py-0.5 font-mono text-[10px] ring-1 ring-slate-200">V</kbd> Voice切替
              {' · '}
              <kbd className="rounded bg-white px-1 py-0.5 font-mono text-[10px] ring-1 ring-slate-200">Space</kbd> 再生
            </span>
          </div>
        </div>

        {/* Engraved Standard Notation + TAB Paper Sheet */}
        <div
          ref={sheetContainerRef}
          className="score-paper-sheet overflow-hidden rounded-2xl transition-shadow"
        >
          <ScoreSvg
            score={activeScore}
            width={sheetWidth}
            cursor={cursor}
            playback={playback}
            interactive={true}
            measuresPerRow={measuresPerRow}
            onSelectCell={(pos) => {
              lastDigitRef.current = null;
              setCursor(pos);
              // Preview note if clicking an existing fret!
              const beat =
                activeScore.measures[pos.measureIndex]?.voices[pos.voiceIndex]?.beats[pos.beatIndex];
              const note = beat?.notes.find((n) => n.string === pos.stringNumber);
              if (note && !note.dead) {
                const sounding = getSoundingMidi(
                  activeScore.tuning,
                  activeScore.capo,
                  note.string,
                  note.fret,
                );
                guitarEngine.previewNote(sounding, activeScore.instrument, note.string);
              }
            }}
            onSelectMeasure={(measureIndex) => {
              lastDigitRef.current = null;
              const m = activeScore.measures[measureIndex];
              const vIdx: 0 | 1 =
                cursor.voiceIndex === 1 && m && m.voices[1].beats.length > 0 ? 1 : 0;
              setCursor((prev) => ({
                ...prev,
                measureIndex,
                voiceIndex: vIdx,
                beatIndex: 0,
              }));
            }}
          />

          {/* Quick Append Measure Footer */}
          <div className="flex items-center justify-center border-t border-stone-200/70 bg-[#f6f5f0] py-3">
            <button
              onClick={() => {
                const res = addMeasureAfter(activeScore, activeScore.measures.length - 1);
                commitScore(() => res.score);
                setCursor({
                  measureIndex: res.newMeasureIndex,
                  voiceIndex: 0,
                  beatIndex: 0,
                  stringNumber: 1,
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300/80 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:text-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              末尾に小節を追加
            </button>
          </div>
        </div>
      </main>

      {/* Hidden/Print-Ready High-Res Clean SVG (used for SVG, PNG, and PDF/Print Export) */}
      <div className="print-only-sheet hidden">
        <ScoreSvg
          svgRef={printSvgRef}
          score={activeScore}
          width={1040}
          interactive={false}
          measuresPerRow={measuresPerRow ?? 3}
          showTitleHeader={true}
        />
      </div>

      {/* Responsive Touch Input Dock (Mobile/Tablet default + toggleable on PC) */}
      {showTouchDock && (
        <MobileInputDock
          cursor={cursor}
          tuning={activeScore.tuning}
          selectedBeat={selectedBeat}
          selectedNote={selectedNote}
          canUndo={undoStack.length > 0}
          onInputFret={handleInputFret}
          onInputStringAndFret={handleInputStringAndFret}
          onClearNote={() => commitScore((s) => clearNoteAtCursor(s, cursor))}
          onMoveCursor={moveCursor}
          onSetDuration={(d) => commitScore((s) => setBeatDuration(s, cursor, d))}
          onToggleDot={() => commitScore((s) => toggleBeatDotted(s, cursor))}
          onToggleTie={() => commitScore((s) => toggleNoteTied(s, cursor))}
          onToggleRest={() => commitScore((s) => toggleBeatRest(s, cursor))}
          onChangeVoice={handleChangeVoice}
          onToggleTech={(tech) => commitScore((s) => toggleNoteTechnique(s, cursor, tech))}
          onToggleBeatFlag={(flag) => commitScore((s) => toggleBeatFlag(s, cursor, flag))}
          onInsertBeat={() => {
            const res = insertBeatAfter(activeScore, cursor);
            commitScore(() => res.score);
            setCursor(res.nextCursor);
          }}
          onAddMeasure={() => {
            const res = addMeasureAfter(activeScore, cursor.measureIndex);
            commitScore(() => res.score);
            setCursor({
              measureIndex: res.newMeasureIndex,
              voiceIndex: 0,
              beatIndex: 0,
              stringNumber: cursor.stringNumber,
            });
          }}
          onUndo={handleUndo}
        />
      )}

      {/* Modals */}
      {showLibrary && (
        <LibraryModal
          scores={scores}
          activeScoreId={activeScore.id}
          onSelectScore={handleSelectScore}
          onCreateScore={handleCreateScore}
          onDuplicateScore={handleDuplicateScore}
          onDeleteScore={handleDeleteScore}
          onImportScores={handleImportScores}
          onClose={() => setShowLibrary(false)}
        />
      )}

      {showSettings && (
        <ScoreSettingsModal
          score={activeScore}
          cursor={cursor}
          reverbMix={reverbMix}
          measuresPerRow={measuresPerRow}
          onUpdateScore={(patch) => commitScore((s) => ({ ...s, ...patch }))}
          onUpdateMeasureMeta={(mIdx, patch) =>
            commitScore((s) => updateMeasureMeta(s, mIdx, patch))
          }
          onChangeReverbMix={(mix) => {
            setReverbMix(mix);
            guitarEngine.setReverbMix(mix);
          }}
          onChangeMeasuresPerRow={setMeasuresPerRow}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showExport && (
        <ExportModal
          score={activeScore}
          getPrintSvgElement={() => printSvgRef.current}
          onClose={() => setShowExport(false)}
        />
      )}

      {/* Clean Inline Text Prompt Modal (for Section / Chord) */}
      {textModal && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              textModal.onSubmit(textModal.value);
              setTextModal(null);
            }}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
          >
            <h3 className="text-sm font-bold text-slate-900">{textModal.title}</h3>
            <input
              type="text"
              autoFocus
              value={textModal.value}
              onChange={(e) => setTextModal({ ...textModal, value: e.target.value })}
              placeholder={textModal.placeholder}
              className="mt-3 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTextModal(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                キャンセル
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                決定
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default App;
