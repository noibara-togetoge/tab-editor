import type { Score } from '../types/score';
import { renderScoreToWavBlob } from '../audio/wavExporter';
import { exportScoreToAsciiTab } from './asciiTabExporter';
import { exportScoreToMidiBlob } from './midiExporter';
import { exportScoreToMusicXml } from './musicXmlExporter';

function sanitizeFilename(name: string): string {
  return (name || 'fretcraft-score')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .trim()
    .slice(0, 64) || 'fretcraft-score';
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadMidi(score: Score): void {
  const blob = exportScoreToMidiBlob(score);
  triggerDownload(blob, `${sanitizeFilename(score.title)}.mid`);
}

export function downloadMusicXml(score: Score): void {
  const xml = exportScoreToMusicXml(score);
  const blob = new Blob([xml], { type: 'application/vnd.recordare.musicxml+xml;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFilename(score.title)}.musicxml`);
}

export function downloadAsciiTab(score: Score): void {
  const txt = exportScoreToAsciiTab(score);
  const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFilename(score.title)}_tab.txt`);
}

export function downloadProjectJson(score: Score): void {
  const json = JSON.stringify(
    {
      app: 'FretCraftTabEditor',
      version: 1,
      score,
    },
    null,
    2,
  );
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFilename(score.title)}.fretcraft.json`);
}

export async function downloadWavAudio(score: Score): Promise<void> {
  const blob = await renderScoreToWavBlob(score);
  triggerDownload(blob, `${sanitizeFilename(score.title)}.wav`);
}

export function serializeSvgElement(svgEl: SVGSVGElement): string {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const serializer = new XMLSerializer();
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + serializer.serializeToString(clone);
}

export function downloadSvg(svgEl: SVGSVGElement, title: string): void {
  const svgStr = serializeSvgElement(svgEl);
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFilename(title)}.svg`);
}

export async function downloadPng(svgEl: SVGSVGElement, title: string, scale = 2): Promise<void> {
  const svgStr = serializeSvgElement(svgEl);
  const width = Number(svgEl.getAttribute('width')) || svgEl.viewBox.baseVal.width || 1000;
  const height = Number(svgEl.getAttribute('height')) || svgEl.viewBox.baseVal.height || 600;

  const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = (e) => reject(e);
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');

    ctx.fillStyle = '#FAF9F6';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png');
    });

    triggerDownload(pngBlob, `${sanitizeFilename(title)}.png`);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function parseImportedScoreJson(rawText: string): Score[] {
  const parsed = JSON.parse(rawText);
  if (parsed?.score && Array.isArray(parsed.score.measures)) {
    return [parsed.score as Score];
  }
  if (Array.isArray(parsed?.scores)) {
    return parsed.scores.filter((s: Score) => s && Array.isArray(s.measures));
  }
  if (parsed && Array.isArray(parsed.measures)) {
    return [parsed as Score];
  }
  throw new Error('対応していないJSON形式です');
}
