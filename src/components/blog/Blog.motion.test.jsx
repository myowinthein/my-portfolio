import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Modal from 'react-modal';
import Blog from './Blog';
import useData from '../../hooks/useData';

vi.mock('../../hooks/useData');
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('keeps the background locked until an article finishes fading out', () => {
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', vi.fn(() => Object.assign(new EventTarget(), { matches: false })));
  const state = { blogsData: [], isLoading: false, singleData: { title: 'Article' }, isOpen: true };
  useData.mockReturnValue(state);
  const overflow = document.body.style.overflow;
  const { rerender } = render(<Blog />);
  expect(document.body.style.overflow).toBe('hidden');

  useData.mockReturnValue({ ...state, isOpen: false });
  rerender(<Blog />);
  act(() => { vi.advanceTimersByTime(299); });
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(document.body.style.overflow).toBe('hidden');

  act(() => { vi.advanceTimersByTime(1); });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(document.body.style.overflow).toBe(overflow);
});

it('removes the article dialog immediately when closed with reduced motion, including a live preference change', () => {
  Modal.setAppElement('#__next');
  const media = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', vi.fn(() => media));
  const state = {
    blogsData: [], isLoading: false, singleData: { title: 'Article' },
    isOpen: true, setIsOpen: vi.fn(), handleBlogsData: vi.fn(),
  };
  useData.mockReturnValue(state);
  const { rerender } = render(<Blog />);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  act(() => {
    media.matches = true;
    media.dispatchEvent(new Event('change'));
  });
  useData.mockReturnValue({ ...state, isOpen: false });
  rerender(<Blog />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
