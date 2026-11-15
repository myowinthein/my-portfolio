import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { THEME_STORAGE_KEY } from './theme';

const script = readFileSync('public/theme.js', 'utf8');

afterEach(() => {
  window.__myowinTheme?.destroy();
  delete window.__myowinTheme;
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('standalone page theme', () => {
  it('ships the current shared controller', () => {
    expect(() => execFileSync(process.execPath, ['scripts/generate-theme.mjs', '--check'])).not.toThrow();
  });

  it.each(['light', 'dark'])('restores a saved %s theme on a standalone page', theme => {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    vi.stubGlobal('matchMedia', () => ({ matches: theme === 'light' }));
    window.eval(script);
    expect(document.body).toHaveClass(theme);
    expect(document.documentElement.style.colorScheme).toBe(theme);
  });

  it.each(['privacy-policy', 'cookie-policy', 'terms'])('initializes %s before its content', page => {
    const html = readFileSync(`public/legal/${page}/index.html`, 'utf8');
    expect(html).toContain('<link rel="stylesheet" href="/legal/theme.css">');
    expect(html).toContain('<script src="/theme.js"></script>');
    expect(html.indexOf('<script src="/theme.js"></script>')).toBeLessThan(html.indexOf('<main>'));
  });
});
