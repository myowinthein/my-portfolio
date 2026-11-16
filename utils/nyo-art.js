import sheets from './nyo-art-data.json';
import { NYO_SIZE } from './nyo-config';

export const NYO_SHEETS = sheets;

// Side-view walking and the dangling carry pose were enlarged by matching
// their narrower heads to the front view. Fit their full animation instead,
// using one scale per row to preserve the gait without frame-to-frame pulsing.
const heightFittedRows = { core: [1, 2], special: [2] };
const animationScales = Object.fromEntries(Object.entries(heightFittedRows).map(([name, rows]) => [
  name, Object.fromEntries(rows.map(row => [row, NYO_SIZE.height /
    Math.max(...sheets[name].frames[row].map(frame => frame.rect[3] * sheets[name].unit))])),
]));

export function frameMetrics(cell) {
  const sheet = sheets[cell.sheet] ?? sheets.core;
  const frame = sheet.frames[cell.row]?.[cell.frame] ?? sheet.frames[0][0];
  return {
    ...frame, width: frame.rect[2] * sheet.unit, height: frame.rect[3] * sheet.unit,
    originX: frame.origin[0], sole: frame.origin[1],
    backgroundWidth: sheet.width * sheet.unit, backgroundHeight: sheet.height * sheet.unit,
    backgroundX: -frame.rect[0] * sheet.unit, backgroundY: -frame.rect[1] * sheet.unit,
    scale: Math.min(frame.scale, animationScales[cell.sheet]?.[cell.row] ?? frame.scale) * NYO_SIZE.scale,
  };
}

export function poseBounds(cell, x, feet, flip = 1) {
  const m = frameMetrics(cell);
  return { left: x - (flip < 0 ? m.width - m.originX : m.originX) * m.scale,
    top: feet - m.sole * m.scale, width: m.width * m.scale, height: m.height * m.scale };
}

export function climbGrip(cell) {
  const m = frameMetrics(cell);
  // Original climb atlas: leading paw, measured in its native 192×208 cell.
  const rowTop = cell.row * 208, colLeft = cell.frame * 192;
  const nativeX = [146, 149, 151, 149, 145, 143][cell.frame] ?? 149;
  const nativeY = [83, 77, 69, 73, 81, 87][cell.frame] ?? 77;
  const sheet = sheets.extra;
  return { x: (colLeft + nativeX - m.rect[0]) * sheet.unit,
    y: (rowTop + nativeY - m.rect[1]) * sheet.unit };
}

export function parachuteHands(cell, x, feet) {
  const m = frameMetrics(cell);
  const y = feet + (m.neck - m.head * 0.18 - m.sole) * m.scale;
  const reach = m.head * m.scale * 0.46;
  return [{ x: x - reach, y }, { x: x + reach, y }];
}

export function carryGrip(cell) {
  const m = frameMetrics(cell);
  return { x: m.originX, y: m.neck - m.head * 0.12 };
}

export function drawFrame(element, cell, x, feet, { flip = 1, opacity = 1, url } = {}) {
  const m = frameMetrics(cell);
  element.style.width = `${m.width}px`; element.style.height = `${m.height}px`;
  element.style.backgroundImage = `url("${url ?? sheets[cell.sheet].url}")`;
  element.style.backgroundSize = `${m.backgroundWidth}px ${m.backgroundHeight}px`;
  element.style.backgroundPosition = `${m.backgroundX}px ${m.backgroundY}px`;
  element.style.transformOrigin = `${m.originX}px ${m.sole}px`;
  element.style.transform = `translate3d(${(x-m.originX).toFixed(2)}px, ${(feet-m.sole).toFixed(2)}px, 0) scale(${m.scale*flip}, ${m.scale})`;
  element.style.opacity = String(opacity);
  return poseBounds(cell, x, feet, flip);
}
