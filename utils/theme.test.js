import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getThemeController, handleSwitchValue, THEME_STORAGE_KEY, themeInitScript } from './theme';

let media;
const systemTheme = dark => {
  media.matches = dark;
  media.dispatchEvent(new Event('change'));
};
const notifyStorage = (value, key = THEME_STORAGE_KEY) => {
  window.dispatchEvent(new StorageEvent('storage', {
    key, newValue: value, storageArea: localStorage,
  }));
};
const expectTheme = theme => {
  expect(document.body).toHaveClass(theme);
  expect(document.body).not.toHaveClass(theme === 'light' ? 'dark' : 'light');
  expect(document.documentElement.style.colorScheme).toBe(theme);
};

beforeEach(() => {
  window.__myowinTheme?.destroy();
  delete window.__myowinTheme;
  localStorage.clear();
  document.body.className = 'unrelated-class';
  document.documentElement.style.colorScheme = '';
  media = new EventTarget();
  media.matches = false;
  vi.stubGlobal('matchMedia', vi.fn(() => media));
});

afterEach(() => {
  window.__myowinTheme?.destroy();
  delete window.__myowinTheme;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('theme preference lifecycle', () => {
  it.each([false, true])('uses system dark=%s without saving an automatic choice', dark => {
    media.matches = dark;
    getThemeController();
    expectTheme(dark ? 'dark' : 'light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(document.body).toHaveClass('unrelated-class');
  });

  it('follows live system changes in automatic mode', () => {
    getThemeController();
    systemTheme(true);
    expectTheme('dark');
    systemTheme(false);
    expectTheme('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it.each(['light', 'dark'])('restores an explicit %s choice over the system', theme => {
    media.matches = theme === 'light';
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    getThemeController();
    expectTheme(theme);
    systemTheme(theme !== 'dark');
    expectTheme(theme);
  });

  it('keeps a manual choice authoritative even when it initially matches the system', () => {
    getThemeController();
    handleSwitchValue(false);
    systemTheme(true);
    expectTheme('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    handleSwitchValue(true);
    systemTheme(false);
    expectTheme('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('resumes automatic mode when the override is cleared', () => {
    const controller = getThemeController();
    controller.set('dark');
    controller.set(null);
    expectTheme('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    systemTheme(true);
    expectTheme('dark');
  });

  it.each(['light', 'dark'])('migrates the existing %s preference once', theme => {
    localStorage.setItem('theme-color', theme);
    getThemeController();
    expectTheme(theme);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe(theme);
    expect(localStorage.getItem('theme-color')).toBeNull();
    getThemeController().set(null);
    window.__myowinTheme.destroy();
    delete window.__myowinTheme;
    getThemeController();
    expectTheme('light');
  });

  it.each(['invalid', '', 'system'])('ignores invalid saved value %j', value => {
    localStorage.setItem(THEME_STORAGE_KEY, value);
    getThemeController();
    expectTheme('light');
    systemTheme(true);
    expectTheme('dark');
  });

  it('syncs explicit choices from another tab without writing them back', () => {
    getThemeController();
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    notifyStorage('dark');
    expectTheme('dark');
    systemTheme(false);
    expectTheme('dark');
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    notifyStorage('light');
    expectTheme('light');
    expect(setItem).toHaveBeenCalledExactlyOnceWith(THEME_STORAGE_KEY, 'light');
  });

  it.each([null, 'invalid'])('returns to automatic mode for a remote %j choice', value => {
    handleSwitchValue(true);
    if (value === null) localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, value);
    notifyStorage(value);
    expectTheme('light');
    systemTheme(true);
    expectTheme('dark');
  });

  it('keeps the latest saved choice when an older change or clear arrives', () => {
    handleSwitchValue(true);
    notifyStorage('light');
    expectTheme('dark');
    notifyStorage(null, null);
    expectTheme('dark');
    localStorage.clear();
    notifyStorage('dark');
    expectTheme('light');
  });

  it('handles storage.clear from another tab and ignores other project/session keys', () => {
    handleSwitchValue(true);
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    window.dispatchEvent(new StorageEvent('storage', { key: 'another-project-theme', newValue: 'light' }));
    window.dispatchEvent(new StorageEvent('storage', {
      key: THEME_STORAGE_KEY, newValue: 'light', storageArea: sessionStorage,
    }));
    expectTheme('dark');
    localStorage.clear();
    notifyStorage(null, null);
    expectTheme('light');
  });

  it('keeps manual toggles in memory if obtaining localStorage throws', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('Blocked'); });
    getThemeController();
    expectTheme('light');
    handleSwitchValue(true);
    systemTheme(false);
    expectTheme('dark');
    handleSwitchValue(false);
    systemTheme(true);
    expectTheme('light');
    window.__myowinTheme.destroy();
    delete window.__myowinTheme;
    getThemeController();
    expectTheme('dark');
  });

  it('keeps manual toggles in memory if saving exceeds the storage quota', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Quota'); });
    getThemeController();
    handleSwitchValue(true);
    systemTheme(false);
    expectTheme('dark');
    getThemeController().set(null);
    expectTheme('light');
  });

  it('uses the portfolio dark fallback if matchMedia is unavailable', () => {
    vi.stubGlobal('matchMedia', undefined);
    getThemeController();
    expectTheme('dark');
    handleSwitchValue(false);
    expectTheme('light');
  });

  it('supports the older media-query listener API', () => {
    let onChange;
    media = { matches: false, addListener: vi.fn(listener => { onChange = listener; }), removeListener: vi.fn() };
    getThemeController();
    media.matches = true;
    onChange();
    expectTheme('dark');
    getThemeController().destroy();
    expect(media.removeListener).toHaveBeenCalledWith(onChange);
  });

  it('runs the serialized pre-paint initializer and reuses its controller', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    new Function('window', themeInitScript)(window);
    const initialized = window.__myowinTheme;
    expectTheme('light');
    expect(getThemeController()).toBe(initialized);
    expect(writes).not.toHaveBeenCalled();
  });

  it('notifies Nyo and other listeners when the appearance changes', () => {
    getThemeController();
    const listener = vi.fn();
    window.addEventListener('theme-change', listener);
    handleSwitchValue(true);
    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener('theme-change', listener);
  });
});
