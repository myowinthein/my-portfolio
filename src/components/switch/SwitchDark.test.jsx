import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { THEME_STORAGE_KEY } from '../../../utils/theme';
import SwitchDark from './SwitchDark';

let media;
beforeEach(() => {
  window.__myowinTheme?.destroy();
  delete window.__myowinTheme;
  localStorage.clear();
  document.body.className = '';
  document.documentElement.style.colorScheme = '';
  media = new EventTarget();
  media.matches = true;
  vi.stubGlobal('matchMedia', vi.fn(() => media));
});
afterEach(() => {
  window.__myowinTheme?.destroy();
  delete window.__myowinTheme;
  vi.unstubAllGlobals();
});

describe('SwitchDark', () => {
  it('starts in the system theme without creating an override', () => {
    media.matches = false;
    const html = renderToString(<SwitchDark />);
    const initial = new DOMParser().parseFromString(html, 'text/html');
    expect(initial.querySelector('input').disabled).toBe(true);
    expect(initial.querySelector('.switch-handle')).not.toBeNull();
    render(<SwitchDark />);
    expect(screen.getByRole('checkbox', { name: 'Light theme' })).toBeChecked();
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('restores a saved choice with matching checkbox state', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    render(<SwitchDark />);
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(screen.getByRole('checkbox').closest('label')).toHaveClass('active');
    expect(document.body).toHaveClass('light');
  });

  it('switches both ways with the pointer and persists the manual choice', async () => {
    const user = userEvent.setup();
    render(<SwitchDark />);
    const checkbox = screen.getByRole('checkbox');
    await user.click(checkbox);
    expect(checkbox).toBeChecked();
    expect(document.body).toHaveClass('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    await user.click(checkbox);
    expect(checkbox).not.toBeChecked();
    expect(document.body).toHaveClass('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('updates the checkbox for system and cross-tab changes', () => {
    render(<SwitchDark />);
    const checkbox = screen.getByRole('checkbox');
    act(() => {
      media.matches = false;
      media.dispatchEvent(new Event('change'));
    });
    expect(checkbox).toBeChecked();
    act(() => {
      localStorage.setItem(THEME_STORAGE_KEY, 'dark');
      window.dispatchEvent(new StorageEvent('storage', {
        key: THEME_STORAGE_KEY, newValue: 'dark', storageArea: localStorage,
      }));
    });
    expect(checkbox).not.toBeChecked();
    expect(checkbox.closest('label')).not.toHaveClass('active');
  });

  it('retains keyboard activation and visible focus semantics', async () => {
    const user = userEvent.setup();
    render(<SwitchDark />);
    const checkbox = screen.getByRole('checkbox', { name: 'Light theme' });
    await user.tab();
    expect(checkbox).toHaveFocus();
    await user.keyboard(' ');
    expect(checkbox).toBeChecked();
    expect(document.body).toHaveClass('light');
  });
});
