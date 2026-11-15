import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Modal from 'react-modal';
import Blog from './Blog';
import useData from '../../hooks/useData';

vi.mock('../../hooks/useData');
afterEach(() => vi.unstubAllGlobals());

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
