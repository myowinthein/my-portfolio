import sheets from '../../../utils/nyo-art-data.json';

export function nyoMediaPreferences() {
  const stationary = matches => ({ matches, addEventListener() {}, removeEventListener() {} });
  return {
    desktop: window.matchMedia?.('(min-width: 768px) and (pointer: fine)') ?? stationary(false),
    reduced: window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? stationary(true),
  };
}

// A sheet becomes usable only after decoding succeeds. Stale callbacks from
// an earlier attempt or a disposed controller cannot publish an image.
export function loadNyoImage(url, onReady) {
  let image, timer, generation = 0, attempts = 0, complete = false, disposed = false, pending = false;
  const clearImage = () => { if (image) { image.onload = null; image.onerror = null; } };
  const load = () => {
    if (disposed || complete || pending) return;
    window.clearTimeout(timer); clearImage();
    const ticket = ++generation;
    pending = true;
    image = new window.Image();
    image.fetchPriority = 'low'; image.decoding = 'async';
    const current = image;
    const failed = () => {
      if (disposed || ticket !== generation || complete || !pending) return;
      pending = false; clearImage(); attempts++;
      timer = window.setTimeout(load, Math.min(1000 * 2 ** Math.min(attempts - 1, 5), 30000));
    };
    const ready = () => {
      if (disposed || ticket !== generation || complete || !pending) return;
      pending = false; complete = true; clearImage();
      window.removeEventListener('online', online);
      onReady(current.src);
    };
    current.onload = () => {
      if (disposed || ticket !== generation) return;
      if (typeof current.decode !== 'function') { ready(); return; }
      Promise.resolve().then(() => current.decode()).then(ready, failed);
    };
    current.onerror = failed;
    current.src = attempts ? `${url}?retry=${attempts}` : url;
  };
  const online = () => { if (!pending) load(); };
  window.addEventListener('online', online);
  load();
  return () => {
    disposed = true; generation++; window.clearTimeout(timer); clearImage();
    window.removeEventListener('online', online);
  };
}

// Core is non-critical but immediate. Desktop roaming sheets warm after page
// load during idle time on suitable connections. Other layouts and connections
// can still request sheets for an interaction.
export function createNyoAssetLoader({ onCore, onSheet }) {
  const { desktop, reduced } = nyoMediaPreferences();
  const connection = window.navigator.connection;
  const canWarm = () => desktop.matches && !reduced.matches && !connection?.saveData &&
    !['slow-2g', '2g', '3g'].includes(connection?.effectiveType) && (connection?.downlink ?? Infinity) >= 2;
  const stops = new Map(), queued = new Set();
  let disposed = false, coreReady = false, idleId = null, timer = null;
  const request = name => {
    if (disposed || !sheets[name] || stops.has(name)) return;
    if (!coreReady && name !== 'core') { queued.add(name); return; }
    // Reserve the entry before load: cached/mocked loads may resolve promptly.
    stops.set(name, () => {});
    stops.set(name, loadNyoImage(sheets[name].url, url => {
      if (disposed) return;
      if (name === 'core') {
        coreReady = true; onCore(url);
        for (const sheet of queued) request(sheet);
        queued.clear(); scheduleWarm();
      } else onSheet(name, url);
    }));
  };
  const cancelWarm = () => {
    if (idleId !== null) window.cancelIdleCallback?.(idleId);
    window.clearTimeout(timer); idleId = null; timer = null;
  };
  const warm = () => {
    idleId = null; timer = null;
    if (!disposed && canWarm()) for (const name of ['extra', 'actions', 'special']) request(name);
  };
  const scheduleWarm = () => {
    cancelWarm();
    if (disposed || !coreReady || document.readyState !== 'complete' || !canWarm()) return;
    if (window.requestIdleCallback) idleId = window.requestIdleCallback(warm, { timeout: 2000 });
    else timer = window.setTimeout(warm, 250);
  };
  window.addEventListener('load', scheduleWarm);
  desktop.addEventListener('change', scheduleWarm); reduced.addEventListener('change', scheduleWarm);
  connection?.addEventListener?.('change', scheduleWarm);
  request('core');
  return {
    request,
    dispose() {
      disposed = true; cancelWarm(); queued.clear();
      window.removeEventListener('load', scheduleWarm);
      desktop.removeEventListener('change', scheduleWarm); reduced.removeEventListener('change', scheduleWarm);
      connection?.removeEventListener?.('change', scheduleWarm);
      for (const stop of stops.values()) stop();
      stops.clear();
    },
  };
}
