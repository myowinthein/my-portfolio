import React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import SiteCursor from './SiteCursor';

afterEach(() => vi.unstubAllGlobals());

it('renders the real cursor engine and restores the system cursor after unmount', () => {
  vi.stubGlobal('matchMedia', query => ({
    matches: !query.includes('reduced-motion'),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1));
  vi.stubGlobal('cancelAnimationFrame', vi.fn());

  document.body.style.cursor = 'none';
  const { container, unmount } = render(<SiteCursor />);
  expect(container.querySelector('.site-cursor').children).toHaveLength(2);
  fireEvent.pointerMove(document.body);
  fireEvent.mouseMove(document.body, { clientX: 100, clientY: 100 });
  expect(document.documentElement).toHaveClass('has-custom-cursor');
  expect(document.body.style.cursor).not.toBe('none');
  unmount();
  expect(document.documentElement).not.toHaveClass('has-custom-cursor');
});
