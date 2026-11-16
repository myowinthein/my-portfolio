import { homeEntryPreviewDefinition } from '../src/config/pageMotion';

// Self-contained for the pre-paint script and the React panel. No DOM inside
// React's hydrated tree is edited; root CSS variables control only Home.
export function initializeHomeEntryPreview(win, definition) {
  const { defaults, original, contentEntrances, coverEntrances, entranceEasings, storageKey, queryPrefix } = definition;
  let candidate = {};
  try {
    const params = new win.URL(win.location.href).searchParams;
    if (params.get(`${queryPrefix}reset`) === '1') candidate = original;
    else if (params.get(`${queryPrefix}reset`) === 'recommended') candidate = defaults;
    else if (Object.keys(defaults).some(key => params.has(`${queryPrefix}${key}`))) {
      candidate = Object.fromEntries(Object.keys(defaults).map(key => [key, params.get(`${queryPrefix}${key}`)]));
    } else candidate = JSON.parse(win.sessionStorage.getItem(storageKey) || '{}');
  } catch { /* Blocked storage or malformed saved data falls back safely. */ }
  if (!candidate || typeof candidate !== 'object') candidate = {};
  const pick = (options, key) => options.find(option => option.value === candidate[key]) ?? options.find(option => option.value === defaults[key]);
  const duration = key => {
    const value = Number(candidate[key]);
    return Number.isFinite(value) && value >= 100 && value <= 3000 && value % 50 === 0 ? value : defaults[key];
  };
  const content = pick(contentEntrances, 'content'), cover = pick(coverEntrances, 'cover');
  const contentEasing = pick(entranceEasings, 'contentEasing'), coverEasing = pick(entranceEasings, 'coverEasing');
  const settings = {
    content: content.value, contentDuration: duration('contentDuration'), contentEasing: contentEasing.value,
    cover: cover.value, coverDuration: duration('coverDuration'), coverEasing: coverEasing.value,
  };
  const root = win.document.documentElement;
  const properties = {
    '--home-entry-from-transform': content.transform,
    '--home-entry-to-transform': content.toTransform ?? 'translate3d(0, 0, 0)',
    '--home-entry-from-opacity': content.opacity,
    '--home-entry-content-duration': `${content.value === 'none' ? 0 : settings.contentDuration}ms`,
    '--home-entry-content-easing': contentEasing.css,
    '--home-entry-cover-animation': cover.value === 'none' ? 'none' : 'home-entry-cover',
    '--home-entry-cover-visibility': cover.value === 'none' ? 'hidden' : 'visible',
    '--home-entry-cover-clip': cover.clip,
    '--home-entry-cover-opacity': cover.opacity,
    '--home-entry-cover-duration': `${settings.coverDuration}ms`,
    '--home-entry-cover-easing': coverEasing.css,
  };
  for (const [name, value] of Object.entries(properties)) root.style.setProperty(name, String(value));
  root.setAttribute('data-home-entry-preview', '');
  win.__myowinHomeEntryPreview = settings;
  try { win.sessionStorage.setItem(storageKey, JSON.stringify(settings)); } catch { /* URL fields still survive a reload. */ }
  return settings;
}

export function getHomeEntryPreview() {
  return window.__myowinHomeEntryPreview ?? initializeHomeEntryPreview(window, homeEntryPreviewDefinition);
}

export const homeEntryPreviewScript = `(${initializeHomeEntryPreview.toString()})(window,${JSON.stringify(homeEntryPreviewDefinition)});`;
