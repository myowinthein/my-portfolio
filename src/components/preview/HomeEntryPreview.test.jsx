import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import HomeEntryPreview from './HomeEntryPreview';
import { homeEntryPreviewDefinition as definition, pageMotionDefaults } from '../../config/pageMotion';
import { initializeHomeEntryPreview } from '../../../utils/home-entry-preview';

beforeEach(() => {
  sessionStorage.clear(); delete window.__myowinHomeEntryPreview; history.replaceState({}, '', '/');
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
  vi.unstubAllGlobals(); delete window.__myowinHomeEntryPreview; history.replaceState({}, '', '/');
  document.documentElement.removeAttribute('data-home-entry-preview');
});

it('keeps edited fields after render and uses a native full-page GET reload', () => {
  const { rerender } = render(<HomeEntryPreview />);
  const content = screen.getByLabelText('Content animation');
  fireEvent.change(content, { target: { value: 'zoom-out' } });
  fireEvent.change(screen.getByLabelText('Cover animation'), { target: { value: 'wipe-up' } });
  fireEvent.change(screen.getByLabelText('Content duration (ms)'), { target: { value: '700' } });
  rerender(<HomeEntryPreview />);
  expect(content).toHaveValue('zoom-out');
  const form = screen.getByRole('button', { name: 'Apply & reload' }).closest('form');
  expect(form).toHaveAttribute('method', 'get'); expect(form).toHaveAttribute('action', '/');
  const fields = Object.fromEntries(new FormData(form));
  expect(fields).toMatchObject({ 'motion-content': 'zoom-out', 'motion-cover': 'wipe-up', 'motion-contentDuration': '700' });
  history.replaceState({}, '', `/?${new URLSearchParams(fields)}`);
  initializeHomeEntryPreview(window, definition);
  expect(window.__myowinHomeEntryPreview).toMatchObject({ content: 'zoom-out', cover: 'wipe-up', contentDuration: 700 });
});

it('restores the same selected fields when the panel remounts after a reload', () => {
  const chosen = { ...pageMotionDefaults, content: 'fade-left', cover: 'fade', coverEasing: 'ease-out' };
  sessionStorage.setItem(definition.storageKey, JSON.stringify(chosen));
  const view = render(<HomeEntryPreview />);
  expect(screen.getByLabelText('Content animation')).toHaveValue('fade-left');
  view.unmount(); delete window.__myowinHomeEntryPreview;
  render(<HomeEntryPreview />);
  expect(screen.getByLabelText('Cover animation')).toHaveValue('fade');
  expect(screen.getByLabelText('Cover easing')).toHaveValue('ease-out');
});

it('offers a reset that bypasses invalid draft durations', () => {
  render(<HomeEntryPreview />);
  const reset = screen.getByRole('button', { name: 'Restore original' });
  expect(reset).toHaveAttribute('type', 'submit'); expect(reset).toHaveAttribute('name', 'motion-reset');
  expect(reset).toHaveAttribute('value', '1'); expect(reset).toHaveAttribute('formnovalidate');
  expect(screen.getByLabelText('Content duration (ms)')).toHaveAttribute('min', '100');
  expect(screen.getByLabelText('Content duration (ms)')).toHaveAttribute('max', '3000');
  const recommended = screen.getByRole('button', { name: 'Try recommendation' });
  expect(recommended).toHaveAttribute('name', 'motion-reset');
  expect(recommended).toHaveAttribute('value', 'recommended');
  expect(recommended).toHaveAttribute('formnovalidate');
  expect(screen.getByText(/Recommended: Gentle rise \(40px\) \(650 ms, Ease out\) \+ No cover/)).toBeInTheDocument();
  expect(screen.getByText(/Original: Fade up \(1200 ms\) \+ Top to bottom \(900 ms\)/)).toBeInTheDocument();
});

it('explains why reduced-motion users do not see the selected animations', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  render(<HomeEntryPreview />);
  expect(screen.getByRole('status')).toHaveTextContent('Reduced motion is enabled');
});
