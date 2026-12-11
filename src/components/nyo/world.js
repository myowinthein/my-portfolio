import { NYO_SIZE } from '../../../utils/nyo-config';

// Measure rendered text and component borders; no invisible waypoint rails.
const TEXT_SURFACES = "h1, h2, h3, h4, h5, h6, p, li, blockquote, span, [data-nyo-text]";
const INTERACTIVE = 'a, button, input, textarea, select, label, [role="button"], [role="tab"], [contenteditable]:not([contenteditable="false"])';

export function readNyoViewport() {
  const top = window.scrollY;
  const bottom = top + window.innerHeight;
  return { top, bottom, floor: bottom - 12, ceiling: top + 4 };
}

export function createWorldReader() {
  const ids = new WeakMap();
  let sequence = 0;
  let textContext;
  const sources = new Map();
  const idFor = (element) => {
    if (!ids.has(element)) ids.set(element, `surface-${sequence++}`);
    return ids.get(element);
  };
  const readWorld = ({ includeHeadingPerch = false, freePlacement = false, standingOn = null } = {}) => {
    sources.clear();
    const hidden = (element) => {
      if (element.closest('[hidden], [aria-hidden="true"]')) return true;
      const style = getComputedStyle(element);
      return style.display === "none" || ["hidden", "collapse"].includes(style.visibility);
    };
    const visible = (element) => element.getClientRects().length && !hidden(element);
    const track = (id, element, measure) => sources.set(id, {
      element, measure: () => element.isConnected && visible(element) ? measure() : null,
    });
    const documentRect = (rect) => rect && ({ left: rect.left + window.scrollX,
      right: rect.right + window.scrollX, top: rect.top + window.scrollY, bottom: rect.bottom + window.scrollY });
    const root = document.querySelector(".tab-panel_list, .error_page");
    const portraits = [...(root?.querySelectorAll(".home .bg, .home .main-img-mobile") ?? [])];
    const portrait = portraits.find(visible);
    const portraitRect = portrait?.getBoundingClientRect();
    if (portrait) track('home-portrait', portrait, () => documentRect(portrait.getBoundingClientRect()));
    // Heading perches are a calm mobile layout, not a desktop roaming lock.
    const perchHeading = includeHeadingPerch ? root?.querySelector(
      ".portfolio .title-section h1, .contact .title-section h1, .about .title-section h1",
    ) : null;
    let perchRect = perchHeading && visible(perchHeading) ? perchHeading.getBoundingClientRect() : null;
    if (perchRect) {
      const range = document.createRange();
      range.selectNodeContents(perchHeading);
      perchRect = Array.from(range.getClientRects?.() ?? [])
        .find((rect) => rect.width > 0 && rect.height > 0) ?? perchRect;
      let inkInset = 0;
      if (perchHeading.textContent.trim()) {
        textContext ??= document.createElement("canvas").getContext("2d");
        if (textContext) {
          const style = getComputedStyle(perchHeading);
          textContext.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
          const metrics = textContext.measureText(perchHeading.textContent);
          // Range rectangles include the font's ascender space above the ink.
          const inset = metrics.fontBoundingBoxAscent - metrics.actualBoundingBoxAscent;
          if (Number.isFinite(inset)) {
            inkInset = Math.max(0, inset);
            perchRect = { left: perchRect.left, top: perchRect.top + inkInset };
          }
        }
      }
      track('heading-perch', perchHeading, () => {
        const rect = Array.from(range.getClientRects?.() ?? [])
          .find(rect => rect.width > 0 && rect.height > 0) ?? perchHeading.getBoundingClientRect();
        return { left: rect.left + window.scrollX, top: rect.top + window.scrollY + inkInset };
      });
    }
    // Home's portrait column gives Nyo room without crossing the introduction
    // or resume link. Other sections retain their full rendered world.
    const width = !freePlacement && portrait?.classList.contains("bg")
      ? Math.min(document.documentElement.clientWidth, portraitRect.right + window.scrollX)
      : document.documentElement.clientWidth;
    const height = Math.max(document.documentElement.scrollHeight, window.innerHeight);
    const platforms = [];
    const walls = [];
    const dropZones = [];
    const boundsFor = rect => {
      if (!rect) return null;
      const left = Math.max(24, rect.left + window.scrollX);
      const right = Math.min(width - (freePlacement ? 24 : 105), rect.right + window.scrollX);
      const top = rect.top + window.scrollY;
      if (right - left < 38 || top < 95 || rect.height < 1) return null;
      return { left, right, top, bottom: rect.bottom + window.scrollY };
    };
    const add = (rect, id, solid, element, measure, dropZone = true) => {
      const bounds = boundsFor(rect);
      if (!bounds) return;
      track(id, element, () => boundsFor(measure()));
      const { left, right, top } = bounds;
      if (id !== standingOn && platforms.some((p) => Math.abs(p.top - top) < 5 && p.left <= left && p.right >= right)) return;
      platforms.push({ id, left, right, top });
      if (dropZone) dropZones.push({ id, ...bounds });
      if (solid && rect.height >= 35) walls.push({ id, left, right, top, bottom: rect.bottom + window.scrollY });
    };
    if (root) {
      root.querySelectorAll(".home .bg, .project-item, .post-thumb, .button, .credential-item, .box-stats, .edu-list, [data-nyo-solid]").forEach((element) => {
        if (!visible(element)) return;
        add(element.getBoundingClientRect(), idFor(element), true, element, () => element.getBoundingClientRect());
      });
      root.querySelectorAll("[data-nyo-platform]").forEach((element) => {
        if (visible(element)) add(element.getBoundingClientRect(), idFor(element), false, element, () => element.getBoundingClientRect());
      });
      root.querySelectorAll(TEXT_SURFACES).forEach((element) => {
        // Page-title foreground/background text moves with AOS and can form
        // overlapping ledges near the ceiling. Keep it out of roaming routes.
        if (!visible(element) || element.closest('.title-section, .project-item, .post-container') || element.closest(INTERACTIVE)) return;
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        let node;
        let line = 0;
        while ((node = walker.nextNode())) {
          if (!node.textContent.trim() || node.parentElement?.closest(INTERACTIVE) ||
              node.parentElement?.closest('.title-section') || hidden(node.parentElement)) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const [index, rect] of Array.from(range.getClientRects()).entries()) {
            add(rect, `${idFor(element)}-line-${line++}`, false, node.parentElement, () => range.getClientRects()[index], false);
          }
        }
      });
    }
    // Stored in document coordinates, but always attached to the window bottom.
    const viewport = readNyoViewport();
    platforms.push({ id: "floor", left: 24, right: width - 24, top: viewport.floor });
    platforms.sort((a, b) => a.top - b.top);
    // The ceiling blocks the head; it is not a landing/walking platform.
    const homePortrait = !freePlacement && portraitRect ? {
      right: portraitRect.right + window.scrollX,
      bottom: portraitRect.bottom + window.scrollY,
      mobile: portrait.classList.contains("main-img-mobile"),
    } : null;
    const headingPerch = !freePlacement && perchRect ? {
      left: perchRect.left + window.scrollX,
      top: perchRect.top + window.scrollY,
    } : null;
    const margin = NYO_SIZE.width * NYO_SIZE.scale / 2 + 8;
    const xBounds = freePlacement ? { left: margin, right: width - margin } : undefined;
    return { platforms, walls, dropZones, width, height, xBounds, ceiling: viewport.ceiling, homePortrait, headingPerch };
  };
  // Only the current attachment is sampled at display cadence. The rest of
  // the world retains its slower discovery cadence while AOS is moving it.
  readWorld.trackMotion = (id, movingElements, settle = false) => {
    const source = sources.get(id);
    if (!source) return null;
    const moving = [...movingElements].some(element => element.contains(source.element));
    if (!moving && !settle) return null;
    const bounds = source.measure();
    return bounds ? { ...bounds, moving } : null;
  };
  return readWorld;
}
