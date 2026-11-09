import React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import SiteCursor from './SiteCursor';

afterEach(() => vi.unstubAllGlobals());

it('renders a decorative halo while keeping the native pointer visible', () => {
  vi.stubGlobal('matchMedia', query => ({
    matches: !query.includes('reduced-motion'),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1));
  vi.stubGlobal('cancelAnimationFrame', vi.fn());

  document.body.style.cursor = 'none';
  const { container, unmount } = render(<SiteCursor />);
  const visual = container.querySelector('.site-cursor');
  expect(visual.children).toHaveLength(2);
  expect(visual.lastElementChild).toHaveStyle({ display: 'none' });
  fireEvent.pointerMove(document.body);
  fireEvent.mouseMove(document.body, { clientX: 100, clientY: 100 });
  expect(document.documentElement).toHaveClass('has-cursor-halo');
  expect(document.body.style.cursor).not.toBe('none');
  unmount();
  expect(document.documentElement).not.toHaveClass('has-cursor-halo');
});
