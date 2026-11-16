import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { homeEntryPreviewDefinition as definition, originalPageMotion, pageMotionDefaults } from '../src/config/pageMotion';
import { homeEntryPreviewScript, initializeHomeEntryPreview } from './home-entry-preview';

const initialize = () => initializeHomeEntryPreview(window, definition);
const stored = () => JSON.parse(sessionStorage.getItem(definition.storageKey));
const query = settings => `/?${new URLSearchParams(Object.entries(settings).map(([key, value]) => [`motion-${key}`, value]))}`;
beforeEach(() => { sessionStorage.clear(); delete window.__myowinHomeEntryPreview; history.replaceState({}, '', '/'); });
afterEach(() => {
  vi.restoreAllMocks(); document.documentElement.removeAttribute('data-home-entry-preview');
  for (const key of [...document.documentElement.style]) if (key.startsWith('--home-entry-')) document.documentElement.style.removeProperty(key);
  delete window.__myowinHomeEntryPreview; history.replaceState({}, '', '/');
});

describe('Home entrance preview bootstrap', () => {
  it('defaults to the recommended short upward fade with no cover', () => {
    expect(initialize()).toEqual(pageMotionDefaults);
    const style = document.documentElement.style;
    expect(style.getPropertyValue('--home-entry-from-transform')).toBe('translate3d(0, 40px, 0)');
    expect(style.getPropertyValue('--home-entry-content-duration')).toBe('650ms');
    expect(style.getPropertyValue('--home-entry-content-easing')).toBe('ease-out');
    expect(style.getPropertyValue('--home-entry-cover-animation')).toBe('none');
    expect(style.getPropertyValue('--home-entry-cover-visibility')).toBe('hidden');
    expect(style.getPropertyValue('--home-entry-cover-duration')).toBe('900ms');
    expect(style.getPropertyValue('--home-entry-cover-easing')).toBe('cubic-bezier(0.77, 0, 0.175, 1)');
  });
  it('uses the selected pair before content exists and restores it after a reload without query fields', () => {
    const selected = { content: 'flip-up', contentDuration: 650, contentEasing: 'ease-out', cover: 'wipe-right', coverDuration: 400, coverEasing: 'linear' };
    history.replaceState({}, '', query(selected));
    // Execute the actual serialized Document script, not just its source helper.
    new Function('window', homeEntryPreviewScript)(window);
    expect(window.__myowinHomeEntryPreview).toEqual(selected); expect(stored()).toEqual(selected);
    expect(document.documentElement.style.getPropertyValue('--home-entry-from-transform')).toContain('rotateX(-100deg)');
    expect(document.documentElement.style.getPropertyValue('--home-entry-cover-clip')).toBe('inset(0 0 0 100%)');
    history.replaceState({}, '', '/'); delete window.__myowinHomeEntryPreview;
    expect(initialize()).toEqual(selected);
  });
  it('falls back safely for malformed storage, invalid options and injected CSS', () => {
    sessionStorage.setItem(definition.storageKey, '{bad'); expect(initialize()).toEqual(pageMotionDefaults);
    history.replaceState({}, '', query({ content: 'url(javascript:bad)', cover: '__proto__', contentDuration: -1, coverDuration: 99999, contentEasing: 'bad', coverEasing: 'bad' }));
    expect(initialize()).toEqual(pageMotionDefaults);
    sessionStorage.setItem(definition.storageKey, 'null'); history.replaceState({}, '', '/'); expect(initialize()).toEqual(pageMotionDefaults);
  });
  it('uses defaults for omitted fields in a shared URL instead of leaking a previous pair', () => {
    sessionStorage.setItem(definition.storageKey, JSON.stringify({ ...pageMotionDefaults, cover: 'wipe-left' }));
    history.replaceState({}, '', query({ content: 'zoom-in' }));
    expect(initialize()).toEqual({ ...pageMotionDefaults, content: 'zoom-in' });
  });
  it('keeps URL selections when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    history.replaceState({}, '', query({ content: 'slide-left', cover: 'fade' }));
    expect(initialize()).toMatchObject({ content: 'slide-left', cover: 'fade' });
    delete window.__myowinHomeEntryPreview; expect(initialize()).toMatchObject({ content: 'slide-left', cover: 'fade' });
  });
  it('restores original settings even when submitted fields and saved preferences differ', () => {
    sessionStorage.setItem(definition.storageKey, JSON.stringify({ ...pageMotionDefaults, content: 'zoom-in' }));
    history.replaceState({}, '', '/?motion-reset=1&motion-content=flip-left');
    expect(initialize()).toEqual(originalPageMotion); expect(stored()).toEqual(originalPageMotion);
  });
  it('loads the recommendation over both old saved settings and URL fields', () => {
    sessionStorage.setItem(definition.storageKey, JSON.stringify(originalPageMotion));
    history.replaceState({}, '', '/?motion-reset=recommended&motion-content=flip-left&motion-cover=wipe-right');
    expect(initialize()).toEqual(pageMotionDefaults); expect(stored()).toEqual(pageMotionDefaults);
  });
  it('disables both layers independently and leaves reduced-motion CSS authoritative', () => {
    history.replaceState({}, '', query({ content: 'none', cover: 'none' })); initialize();
    const style = document.documentElement.style;
    expect(style.getPropertyValue('--home-entry-content-duration')).toBe('0ms');
    expect(style.getPropertyValue('--home-entry-from-opacity')).toBe('1');
    expect(style.getPropertyValue('--home-entry-cover-animation')).toBe('none');
    expect(style.getPropertyValue('--home-entry-cover-visibility')).toBe('hidden');
    const css = readFileSync('src/styles/home-entry-preview.scss', 'utf8');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('animation: none; visibility: hidden;');
    expect(css).not.toContain('!important');
  });
});
