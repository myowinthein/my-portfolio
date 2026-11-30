import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BackToTop from './BackToTop';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([
  { reducedMotion: false, behavior: 'smooth' },
  { reducedMotion: true, behavior: 'instant' },
])('returns keyboard focus to the current page while scrolling $behavior', async ({ reducedMotion, behavior }) => {
  vi.stubGlobal('innerHeight', 800);
  vi.stubGlobal('scrollY', 800);
  vi.stubGlobal('matchMedia', () => ({ matches: reducedMotion }));
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const user = userEvent.setup();
  render(
    <>
      <nav className="header">
        <a href="/">Home</a>
        <a href="/work" aria-current="page">Work</a>
      </nav>
      <BackToTop />
    </>,
  );

  expect(screen.queryByRole('button', { name: 'Back to top' })).not.toBeInTheDocument();
  vi.stubGlobal('scrollY', 801);
  fireEvent.scroll(window);
  const button = screen.getByRole('button', { name: 'Back to top' });
  button.focus();
  await user.keyboard('{Enter}');

  const currentPage = screen.getByRole('link', { name: 'Work' });
  expect(currentPage).toHaveFocus();
  expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, behavior });
  vi.stubGlobal('scrollY', 0);
  fireEvent.scroll(window);
  expect(screen.queryByRole('button', { name: 'Back to top' })).not.toBeInTheDocument();
  expect(currentPage).toHaveFocus();
});
