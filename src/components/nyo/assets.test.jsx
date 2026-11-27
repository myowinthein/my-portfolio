import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createNyoAssetLoader, loadNyoImage } from './assets';
import sheets from '../../../utils/nyo-art-data.json';

let images, idle, desktop, reduced, stops;
const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
beforeEach(() => {
  vi.useFakeTimers(); images = []; stops = []; idle = null;
  desktop = new EventTarget(); desktop.matches = true;
  reduced = new EventTarget(); reduced.matches = false;
  vi.spyOn(document, 'readyState', 'get').mockReturnValue('complete');
  vi.stubGlobal('matchMedia', query => query.includes('reduced-motion') ? reduced : desktop);
  vi.stubGlobal('requestIdleCallback', vi.fn(callback => { idle = callback; return 1; }));
  vi.stubGlobal('cancelIdleCallback', vi.fn(() => { idle = null; }));
  vi.stubGlobal('Image', class {
    constructor() { this.decoded = deferred(); images.push(this); }
    decode() { return this.decoded.promise; }
  });
});
afterEach(() => { for (const stop of stops) stop(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
const load = (url, ready = vi.fn()) => { stops.push(loadNyoImage(url, ready)); return ready; };
const manager = () => {
  const callbacks = { onCore: vi.fn(), onSheet: vi.fn() };
  const loader = createNyoAssetLoader(callbacks); stops.push(() => loader.dispose());
  return { ...loader, ...callbacks };
};
async function decoded(image = images[0]) { image.onload(); await settle(); image.decoded.resolve(); await settle(); }

describe('Nyo asset loading', () => {
  it('publishes only a successfully decoded image, with low fetch priority', async () => {
    const ready = load(sheets.core.url);
    expect(images[0]).toMatchObject({ src: sheets.core.url, fetchPriority: 'low', decoding: 'async' });
    images[0].onload(); await settle(); expect(ready).not.toHaveBeenCalled();
    images[0].decoded.resolve(); await settle(); expect(ready).toHaveBeenCalledExactlyOnceWith(sheets.core.url);
  });
  it('retries a decode rejection without publishing the broken sheet', async () => {
    const ready = load(sheets.actions.url);
    images[0].onload(); await settle(); images[0].decoded.reject(new Error('EncodingError')); await settle();
    expect(ready).not.toHaveBeenCalled(); vi.advanceTimersByTime(999); expect(images).toHaveLength(1);
    vi.advanceTimersByTime(1); expect(images[1].src).toBe(`${sheets.actions.url}?retry=1`);
    await decoded(images[1]); expect(ready).toHaveBeenCalledExactlyOnceWith(images[1].src);
  });
  it('backs off network errors and recovers online without duplicating an in-flight request', async () => {
    const ready = load(sheets.core.url);
    window.dispatchEvent(new Event('online')); expect(images).toHaveLength(1);
    images[0].onerror(); vi.advanceTimersByTime(1000); images[1].onerror();
    vi.advanceTimersByTime(1999); expect(images).toHaveLength(2);
    window.dispatchEvent(new Event('online')); expect(images).toHaveLength(3);
    window.dispatchEvent(new Event('online')); vi.advanceTimersByTime(30000); expect(images).toHaveLength(3);
    await decoded(images[2]); expect(ready).toHaveBeenCalledOnce();
    window.dispatchEvent(new Event('online')); expect(images).toHaveLength(3);
  });
  it.each(['resolve', 'reject'])('ignores decode %s after disposal', async result => {
    const ready = load(sheets.core.url); images[0].onload(); await settle(); stops[0]();
    images[0].decoded[result](result === 'reject' ? new Error('cancelled') : undefined); await settle();
    vi.advanceTimersByTime(30000); expect(ready).not.toHaveBeenCalled(); expect(images).toHaveLength(1);
    expect(images[0].onload).toBeNull(); expect(images[0].onerror).toBeNull();
  });
  it('warms optional sheets only after core decode, page load and idle', async () => {
    const state = vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading');
    const loader = manager(); expect(images.map(image => image.src)).toEqual([sheets.core.url]);
    await decoded(); expect(loader.onCore).toHaveBeenCalledOnce(); expect(idle).toBeNull();
    state.mockReturnValue('complete'); window.dispatchEvent(new Event('load'));
    expect(images).toHaveLength(1); expect(requestIdleCallback).toHaveBeenCalledWith(expect.any(Function), { timeout: 2000 });
    idle(); expect(images.map(image => image.src)).toEqual(Object.values(sheets).map(sheet => sheet.url));
    expect(images.every(image => image.fetchPriority === 'low')).toBe(true);
    await decoded(images[2]); expect(loader.onSheet).toHaveBeenCalledWith('actions', sheets.actions.url);
  });
  it.each(['mobile', 'reduced'])('keeps %s core-only until an interaction requests a sheet', async mode => {
    if (mode === 'mobile') desktop.matches = false; else reduced.matches = true;
    const loader = manager(); await decoded(); vi.advanceTimersByTime(10000);
    expect(images).toHaveLength(1); expect(idle).toBeNull();
    loader.request('actions'); loader.request('actions'); expect(images).toHaveLength(2);
    expect(images[1].src).toBe(sheets.actions.url); await decoded(images[1]);
    expect(loader.onSheet).toHaveBeenCalledExactlyOnceWith('actions', sheets.actions.url);
  });
  it('queues deduplicated demand until core is usable and responds to pointer preference changes', async () => {
    desktop.matches = false; const loader = manager();
    loader.request('special'); loader.request('special'); loader.request('bogus'); expect(images).toHaveLength(1);
    await decoded(); expect(images.map(image => image.src)).toEqual([sheets.core.url, sheets.special.url]);
    desktop.matches = true; desktop.dispatchEvent(new Event('change')); expect(idle).toBeTypeOf('function'); idle();
    expect(images).toHaveLength(4); expect(images.filter(image => image.src === sheets.special.url)).toHaveLength(1);
  });
  it.each([{ saveData: true }, { effectiveType: '3g' }, { downlink: 1.6 }])(
    'keeps optional sheet requests on demand with connection constraints %o', async constraint => {
      const connection = Object.assign(new EventTarget(), { saveData: false, effectiveType: '4g', downlink: 10 }, constraint);
      vi.stubGlobal('navigator', { connection });
      const loader = manager();
      await decoded();
      expect(idle).toBeNull();
      expect(images.map(image => image.src)).toEqual([sheets.core.url]);
      loader.request('actions');
      expect(images[1].src).toBe(sheets.actions.url);
      Object.assign(connection, { saveData: false, effectiveType: '4g', downlink: 10 });
      connection.dispatchEvent(new Event('change'));
      expect(idle).toBeTypeOf('function');
      idle();
      expect(new Set(images.map(image => image.src))).toEqual(new Set(Object.values(sheets).map(sheet => sheet.url)));
      expect(images).toHaveLength(4);
    },
  );
  it('cancels idle warming when reduced motion is selected and on disposal', async () => {
    const loader = manager(); await decoded(); const staleIdle = idle;
    reduced.matches = true; reduced.dispatchEvent(new Event('change')); expect(idle).toBeNull();
    staleIdle(); expect(images).toHaveLength(1);
    reduced.matches = false; reduced.dispatchEvent(new Event('change')); expect(idle).toBeTypeOf('function');
    loader.dispose(); expect(idle).toBeNull(); desktop.dispatchEvent(new Event('change')); window.dispatchEvent(new Event('load'));
    loader.request('actions'); expect(images).toHaveLength(1);
  });
  it('keeps a stationary core fallback when media queries are unavailable', async () => {
    vi.stubGlobal('matchMedia', undefined); manager(); await decoded();
    vi.advanceTimersByTime(10000); expect(images).toHaveLength(1); expect(idle).toBeNull();
  });
  it('uses a deferred timer on browsers without requestIdleCallback', async () => {
    vi.stubGlobal('requestIdleCallback', undefined); const loader = manager(); await decoded();
    vi.advanceTimersByTime(249); expect(images).toHaveLength(1); vi.advanceTimersByTime(1); expect(images).toHaveLength(4);
    loader.dispose(); expect(images.every(image => image.onload === null)).toBe(true);
  });
});
