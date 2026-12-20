/**
 * Crisp scalable SVG vector paths and engraving primitives for music notation.
 * Proportions are tuned for a 5-line treble staff with 9px line spacing (36px total height).
 */

/**
 * Generates an engraved tapered musical tie/slur SVG path between (x1, y1) and (x2, y2).
 * Uses two quadratic curves with thicker belly in the middle for authentic Bravura/MuseScore look.
 */
export function buildTiePath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  direction: 'up' | 'down',
  arcHeight?: number,
): string {
  const dx = x2 - x1;
  const dist = Math.hypot(dx, y2 - y1);
  const h = arcHeight ?? Math.max(7, Math.min(18, dist * 0.16 + 5));
  const sign = direction === 'up' ? -1 : 1;
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;

  const outerCtrlY = midY + sign * (h + 2.2);
  const innerCtrlY = midY + sign * Math.max(2.5, h - 0.6);

  return [
    `M ${x1.toFixed(1)} ${y1.toFixed(1)}`,
    `Q ${midX.toFixed(1)} ${outerCtrlY.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`,
    `Q ${midX.toFixed(1)} ${innerCtrlY.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`,
    'Z',
  ].join(' ');
}

/**
 * Treble clef SVG path centered around origin (0, 0) where y=0 is the G4 line (2nd line from bottom).
 * Designed cleanly to span roughly y = -34 to y = +24 at staffLineSpacing = 9.
 */
export const TREBLE_CLEF_PATH =
  'M 2.6 -27.5 C 5.8 -27.5 8.2 -23.5 8.2 -18.5 C 8.2 -11.5 2.5 -6.0 -2.6 -1.5 ' +
  'C -7.2 2.5 -10.2 6.8 -10.2 12.2 C -10.2 18.8 -5.0 23.8 1.8 23.8 ' +
  'C 7.8 23.8 12.0 19.2 12.0 13.4 C 12.0 7.8 7.8 4.0 2.8 4.0 ' +
  'C -1.5 4.0 -4.8 7.0 -4.8 11.0 C -4.8 14.0 -2.8 16.4 0.2 17.2 ' +
  'C -1.6 15.8 -2.2 13.8 -2.2 11.8 C -2.2 9.0 0.0 7.0 2.8 7.0 ' +
  'C 6.0 7.0 8.5 9.8 8.5 13.6 C 8.5 18.0 5.4 21.0 1.4 21.0 ' +
  'C -3.4 21.0 -6.8 17.2 -6.8 11.6 C -6.8 6.8 -3.6 2.8 1.2 -1.4 ' +
  'C 6.8 -6.2 10.6 -11.5 10.6 -18.8 C 10.6 -25.4 6.8 -31.0 2.0 -31.0 ' +
  'C -1.6 -31.0 -3.4 -26.5 -3.4 -21.2 C -3.4 -14.5 -0.8 -6.0 1.0 4.0 ' +
  'L 3.2 18.8 C 3.8 23.2 4.2 26.8 3.6 29.5 C 3.0 32.0 1.0 33.4 -1.4 33.4 ' +
  'C -4.2 33.4 -6.4 31.4 -6.4 28.8 C -6.4 26.6 -4.8 25.0 -2.8 25.0 ' +
  'C -1.0 25.0 0.4 26.2 0.4 28.0 C 0.4 29.6 -0.8 30.8 -2.2 30.8 ' +
  'C -1.4 31.6 -0.2 31.8 1.0 31.0 C 2.0 30.2 2.4 28.2 1.8 24.4 ' +
  'L -0.8 4.4 C -2.4 -5.8 -1.8 -14.8 -1.2 -20.5 C -0.8 -24.6 0.6 -27.5 2.6 -27.5 Z';

/**
 * Quarter rest path centered around y=0 (middle line B4), height ~24px
 */
export const QUARTER_REST_PATH =
  'M -2.2 -12.5 L 3.8 -5.2 C 0.6 -2.4 -1.4 0.0 1.0 3.0 L 3.6 6.2 ' +
  'C 0.4 5.2 -2.4 6.4 -2.4 9.0 C -2.4 10.8 -1.2 12.2 0.8 13.4 L 0.2 14.2 ' +
  'C -3.4 12.4 -5.2 9.8 -5.2 7.2 C -5.2 4.4 -3.2 2.4 0.2 2.8 L -3.8 -2.4 ' +
  'C -0.6 -5.0 1.2 -7.4 -1.0 -10.4 L -3.0 -12.0 Z';

/**
 * Eighth rest path centered at (0, 0)
 */
export const EIGHTH_REST_PATH =
  'M -1.5 -5.8 C 0.2 -5.8 1.5 -4.6 1.5 -3.0 C 1.5 -1.4 0.4 -0.3 -1.0 -0.3 ' +
  'C 1.0 -0.4 2.8 -1.5 4.2 -3.8 L 5.2 -3.4 L 0.2 11.2 L -1.8 11.2 L 2.2 -0.2 ' +
  'C 0.8 1.2 -1.0 1.8 -2.6 1.2 C -4.2 0.6 -5.0 -0.9 -4.8 -2.6 ' +
  'C -4.6 -4.5 -3.2 -5.8 -1.5 -5.8 Z';

/**
 * Sixteenth rest path centered at (0, 0)
 */
export const SIXTEENTH_REST_PATH =
  'M -0.8 -8.8 C 0.8 -8.8 2.0 -7.6 2.0 -6.1 C 2.0 -4.7 1.0 -3.6 -0.2 -3.6 ' +
  'C 1.6 -3.8 3.2 -4.8 4.4 -6.8 L 5.4 -6.4 L -0.4 12.0 L -2.3 12.0 L 0.4 3.4 ' +
  'C -0.8 4.4 -2.2 4.8 -3.6 4.3 C -5.0 3.8 -5.8 2.4 -5.6 0.8 ' +
  'C -5.4 -0.9 -4.1 -2.0 -2.6 -2.0 C -1.2 -2.0 -0.1 -0.9 -0.1 0.5 ' +
  'C -0.1 1.6 -0.9 2.4 -1.8 2.6 C -0.4 2.4 1.0 1.4 2.1 -0.4 L 2.9 -3.0 ' +
  'C 1.6 -1.8 0.0 -1.2 -1.5 -1.8 C -3.0 -2.4 -3.8 -3.8 -3.6 -5.5 ' +
  'C -3.4 -7.4 -2.2 -8.8 -0.8 -8.8 Z';

/**
 * Sharp symbol centered at (0, 0)
 */
export const SHARP_PATH =
  'M -2.2 -8.5 L -1.1 -8.5 L -1.1 -3.3 L 1.4 -4.1 L 1.4 -9.2 L 2.5 -9.2 L 2.5 -4.4 ' +
  'L 4.0 -4.9 L 4.0 -2.7 L 2.5 -2.2 L 2.5 1.8 L 4.0 1.3 L 4.0 3.5 L 2.5 4.0 L 2.5 8.6 ' +
  'L 1.4 8.6 L 1.4 4.3 L -1.1 5.1 L -1.1 9.5 L -2.2 9.5 L -2.2 5.4 L -3.7 5.9 L -3.7 3.7 ' +
  'L -2.2 3.2 L -2.2 -0.8 L -3.7 -0.3 L -3.7 -2.5 L -2.2 -3.0 Z ' +
  'M -1.1 -1.1 L -1.1 2.9 L 1.4 2.1 L 1.4 -1.9 Z';

/**
 * Flat symbol centered at (0, 0)
 */
export const FLAT_PATH =
  'M -2.6 -11.5 L -1.4 -11.5 L -1.4 -1.4 C -0.3 -2.6 1.1 -3.1 2.2 -2.5 ' +
  'C 3.6 -1.8 3.9 0.2 3.0 2.0 C 2.0 3.9 -0.3 5.3 -2.6 6.4 Z ' +
  'M -1.4 0.2 L -1.4 4.4 C 0.1 3.5 1.4 2.4 1.8 1.2 C 2.2 0.0 1.8 -1.0 0.8 -1.1 ' +
  'C 0.0 -1.2 -0.8 -0.6 -1.4 0.2 Z';

/**
 * Natural symbol centered at (0, 0)
 */
export const NATURAL_PATH =
  'M -2.4 -9.5 L -1.3 -9.5 L -1.3 -2.5 L 2.4 -3.6 L 2.4 9.5 L 1.3 9.5 L 1.3 2.5 L -2.4 3.6 Z ' +
  'M -1.3 -0.4 L -1.3 1.6 L 1.3 0.8 L 1.3 -1.2 Z';

/**
 * Curved flag attached to stem tip (0, 0)
 */
export function buildFlagPath(direction: 'up' | 'down', index = 0): string {
  const dy = index * 5.2;
  if (direction === 'up') {
    return `M 0 ${dy} C 2.5 ${dy + 3.5} 8.2 ${dy + 6.5} 7.6 ${dy + 13.2} C 7.2 ${dy + 16.0} 5.4 ${dy + 18.2} 4.2 ${dy + 19.2} C 5.8 ${dy + 15.8} 6.2 ${dy + 12.8} 5.0 ${dy + 9.6} C 3.8 ${dy + 6.8} 1.8 ${dy + 5.2} 0 ${dy + 4.4} Z`;
  }
  return `M 0 ${-dy} C 2.5 ${-dy - 3.5} 8.2 ${-dy - 6.5} 7.6 ${-dy - 13.2} C 7.2 ${-dy - 16.0} 5.4 ${-dy - 18.2} 4.2 ${-dy - 19.2} C 5.8 ${-dy - 15.8} 6.2 ${-dy - 12.8} 5.0 ${-dy - 9.6} C 3.8 ${-dy - 6.8} 1.8 ${-dy - 5.2} 0 ${-dy - 4.4} Z`;
}
