import type { Score } from '../types/score';
import {
  createAcousticFingerstyleDemoScore,
  getInitialDemoScores,
} from '../data/demoScores';

const DB_NAME = 'FretCraftTabEditorDB';
const DB_VERSION = 1;
const STORE_NAME = 'scores';
const LS_FALLBACK_KEY = 'fretcraft_scores_fallback_v1';
const LS_ACTIVE_ID_KEY = 'fretcraft_active_score_id_v1';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

function readFallbackScores(): Score[] {
  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeFallbackScores(scores: Score[]): void {
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(scores));
  } catch {
    // Ignore quota errors on fallback
  }
}

export function getLastActiveScoreId(): string | null {
  try {
    return localStorage.getItem(LS_ACTIVE_ID_KEY);
  } catch {
    return null;
  }
}

export function setLastActiveScoreId(id: string): void {
  try {
    localStorage.setItem(LS_ACTIVE_ID_KEY, id);
  } catch {
    // ignore
  }
}

export async function listScores(): Promise<Score[]> {
  try {
    const db = await openDB();
    let scores = await new Promise<Score[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as Score[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (scores.length === 0) {
      const demos = getInitialDemoScores();
      for (const s of demos) {
        await saveScore(s);
      }
      return demos.sort((a, b) => b.updatedAt - a.updatedAt);
    }
    // Replace legacy demo_fingerstyle_intro with the new original acoustic sample
    if (scores.some((s) => s.id === 'demo_fingerstyle_intro')) {
      await deleteScore('demo_fingerstyle_intro');
      scores = scores.filter((s) => s.id !== 'demo_fingerstyle_intro');
      if (!scores.some((s) => s.id === 'demo_acoustic_breeze')) {
        const fresh = createAcousticFingerstyleDemoScore();
        await saveScore(fresh);
        scores.unshift(fresh);
      }
      if (getLastActiveScoreId() === 'demo_fingerstyle_intro') {
        setLastActiveScoreId('demo_acoustic_breeze');
      }
    }
    return scores.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    let fallback = readFallbackScores();
    if (fallback.length === 0) {
      const demos = getInitialDemoScores();
      writeFallbackScores(demos);
      return demos;
    }
    if (fallback.some((s) => s.id === 'demo_fingerstyle_intro')) {
      fallback = fallback.filter((s) => s.id !== 'demo_fingerstyle_intro');
      if (!fallback.some((s) => s.id === 'demo_acoustic_breeze')) {
        fallback.unshift(createAcousticFingerstyleDemoScore());
      }
      writeFallbackScores(fallback);
    }
    return fallback.sort((a, b) => b.updatedAt - a.updatedAt);
  }
}

export async function saveScore(score: Score): Promise<void> {
  const toSave: Score = { ...score, updatedAt: Date.now() };
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(toSave);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // fallback below
  }
  // Keep localStorage mirror updated for instant resilience
  const existing = readFallbackScores().filter((s) => s.id !== toSave.id);
  existing.unshift(toSave);
  writeFallbackScores(existing);
}

export async function deleteScore(id: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // fallback below
  }
  const existing = readFallbackScores().filter((s) => s.id !== id);
  writeFallbackScores(existing);
}

export async function exportAllBackupJson(): Promise<string> {
  const all = await listScores();
  return JSON.stringify(
    {
      app: 'FretCraftTabEditor',
      version: 1,
      exportedAt: new Date().toISOString(),
      scores: all,
    },
    null,
    2,
  );
}
