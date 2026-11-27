export const THEME_STORAGE_KEY = 'myowin-dev-theme';

// Self-contained so the same controller can run before page content is painted
// and be reused by React without a second, competing initialization path.
export function initializeTheme(win, storageKey) {
  const validChoice = value => value === 'light' || value === 'dark';
  let choice = null;
  let media;
  try {
    media = win.matchMedia('(prefers-color-scheme: dark)');
  } catch {
    // Dark is this portfolio's fallback when system preference is unavailable.
  }
  try {
    const saved = win.localStorage.getItem(storageKey);
    if (validChoice(saved)) {
      choice = saved;
    } else if (saved === null) {
      // Preserve existing visitors' choices, then retire the shared legacy key
      // so clearing the project preference really restores automatic mode.
      const legacy = win.localStorage.getItem('theme-color');
      if (validChoice(legacy)) {
        choice = legacy;
        win.localStorage.setItem(storageKey, legacy);
        win.localStorage.removeItem('theme-color');
      }
    }
  } catch {
    // A manual choice still works for this page when storage is unavailable.
  }

  function apply() {
    const theme = choice || (media ? (media.matches ? 'dark' : 'light') : 'dark');
    const { document } = win;
    const previous = document.documentElement.style.colorScheme;
    document.documentElement.style.colorScheme = theme;
    document.body.classList.toggle('light', theme === 'light');
    document.body.classList.toggle('dark', theme === 'dark');
    if (previous !== theme) win.dispatchEvent(new win.Event('theme-change'));
  }

  function onSystemChange() {
    if (choice === null) apply();
  }

  function onStorage(event) {
    if (event.key !== storageKey && event.key !== null) return;
    try {
      const storage = win.localStorage;
      if (event.storageArea && event.storageArea !== storage) return;
      // Another tab may have saved a newer choice before this event arrived.
      const saved = storage.getItem(storageKey);
      choice = validChoice(saved) ? saved : null;
    } catch {
      return;
    }
    apply();
  }

  win.addEventListener('storage', onStorage);
  if (media?.addEventListener) media.addEventListener('change', onSystemChange);
  else media?.addListener?.(onSystemChange);
  apply();

  return {
    set(theme) {
      choice = validChoice(theme) ? theme : null;
      try {
        if (choice) win.localStorage.setItem(storageKey, choice);
        else win.localStorage.removeItem(storageKey);
      } catch {
        // Keep the explicit choice in memory; never undo it on system changes.
      }
      apply();
    },
    destroy() {
      win.removeEventListener('storage', onStorage);
      if (media?.removeEventListener) media.removeEventListener('change', onSystemChange);
      else media?.removeListener?.(onSystemChange);
    },
  };
}

export function getThemeController() {
  if (typeof window === 'undefined') return null;
  return window.__myowinTheme || (window.__myowinTheme = initializeTheme(window, THEME_STORAGE_KEY));
}

export function handleSwitchValue(isDark) {
  getThemeController()?.set(isDark ? 'dark' : 'light');
}

export const themeInitScript = `window.__myowinTheme = (${initializeTheme.toString()})(window, ${JSON.stringify(THEME_STORAGE_KEY)});`;
