import { NYO_HEIGHT } from "../../../utils/nyo";

export const CONTROL = 'a, button, input, textarea, select, label, [role="button"], [role="tab"], [contenteditable]:not([contenteditable="false"])';

export function selectedRange() {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0);
  const node = range.commonAncestorContainer;
  const element = node.nodeType === 1 ? node : node.parentElement;
  if (!element?.closest(".tab-panel_list, .error_page") || element.closest(CONTROL) ||
      document.activeElement?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return null;
  return range.cloneRange();
}

export function selectionSurface(range, pet) {
  if (!range?.commonAncestorContainer.isConnected || range.collapsed) return null;
  const rects = [...range.getClientRects()].filter((r) => r.width >= 20 && r.height > 0 && r.top > 80 && r.bottom < window.innerHeight - 12);
  const rect = rects.sort((a, b) => Math.hypot(a.left + window.scrollX + a.width / 2 - pet.x, a.top + window.scrollY - pet.y) -
    Math.hypot(b.left + window.scrollX + b.width / 2 - pet.x, b.top + window.scrollY - pet.y))[0];
  return rect ? { id: "selection", left: rect.left + window.scrollX, right: rect.right + window.scrollX,
    top: rect.top + window.scrollY, x: rect.left + window.scrollX + rect.width / 2, y: rect.top + window.scrollY } : null;
}

// Never let the small pet hitbox steal a link, field, or navigation click.
// `controls` is a caller-cached snapshot (see Nyo.jsx) refreshed alongside world
// measurement. The caller refreshes rectangles when layout, scroll, focus,
// hover or an active transition can move a control.
export function readControlRects(controls, button) {
  const rectangles = [];
  for (const control of controls) {
    if (control === button) continue;
    for (const rect of control.getClientRects()) {
      if (rect.width > 0 && rect.height > 0) rectangles.push(rect);
    }
  }
  return rectangles;
}

export function safePetHitbox(button, left, top, width, height, controls, rectangles = readControlRects(controls, button)) {
  // Geometry is read before painting. The sole hit-testing write here affects
  // pointer routing, not layout, and prevents the old pet hitbox hiding a link.
  if (button.style.pointerEvents !== 'none') button.style.pointerEvents = 'none';
  if (rectangles.some(rect => rect.left < left + width && rect.right > left && rect.top < top + height && rect.bottom > top)) return false;
  if (!document.elementFromPoint) return true;
  return [[left + width / 2, top + height / 2], [left, top], [left + width, top],
    [left, top + height], [left + width, top + height]].every(([x, y]) =>
    !document.elementFromPoint(x, y)?.closest(CONTROL));
}

// Placement follows geometry; safePetHitbox independently protects controls.
// A release inside a component places the paws on its top. Otherwise fall in
// the release column, including when the carried paws already overlap a top.
export function dropSurface(world, x, y, releasePoint = null) {
  const floor = world.platforms.find((surface) => surface.id === "floor");
  const visible = surface => surface.top >= (world.ceiling ?? 0) + NYO_HEIGHT &&
    surface.top <= (floor?.top ?? world.height ?? Infinity) && x >= surface.left && x <= surface.right;
  const zone = releasePoint && world.dropZones?.filter(surface => visible(surface) &&
    releasePoint.y >= surface.top && releasePoint.y <= surface.bottom)
    .sort((a, b) => (a.right - a.left) * (a.bottom - a.top) - (b.right - b.left) * (b.bottom - b.top))[0];
  if (zone) return { id: zone.id, left: zone.left, right: zone.right, top: zone.top, x };
  const beneath = world.platforms.filter((surface) => visible(surface) && surface.top >= (releasePoint?.y ?? y) - 12)
    .sort((a, b) => a.top - b.top);
  const landing = beneath[0];
  if (landing) return { ...landing, x };
  return null;
}
