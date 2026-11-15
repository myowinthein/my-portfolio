import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import GalleryImage from './GalleryImage';

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 400, height: 300 });
});
afterEach(() => vi.restoreAllMocks());

async function zoomImage() {
  const user = userEvent.setup();
  const props = { src: '/test.webp', alt: 'Test image', expanded: true, active: true, onExpand: vi.fn() };
  const result = render(<GalleryImage {...props} />);
  const image = screen.getByRole('button', { name: 'Enlarge image' });
  image.setPointerCapture = vi.fn();
  image.hasPointerCapture = vi.fn(() => true);
  image.releasePointerCapture = vi.fn();
  await user.click(image);
  const pointer = (type, x = 100, y = 100) => {
    const event = new Event(type, { bubbles: true });
    Object.assign(event, { pointerId: 1, button: 0, clientX: x, clientY: y });
    fireEvent(image, event);
  };
  return { ...result, user, image, pointer, props };
}

it.each(['pointercancel', 'lostpointercapture'])('restores the grab state and accepts the first keyboard activation after %s', async (type) => {
  const { user, image, pointer } = await zoomImage();
  pointer('pointerdown');
  pointer('pointermove', 140, 140);
  expect(image).toHaveClass('is-panning');
  pointer(type, 140, 140);
  expect(image).not.toHaveClass('is-panning');
  image.focus();
  await user.keyboard('{Enter}');
  expect(image).toHaveAttribute('aria-pressed', 'false');
});

it('suppresses the pointer click after a drag but accepts the next keyboard activation', async () => {
  const { user, image, pointer } = await zoomImage();
  pointer('pointerdown');
  pointer('pointermove', 160, 140);
  pointer('pointerup', 160, 140);
  pointer('lostpointercapture', 160, 140);
  expect(image).not.toHaveClass('is-panning');
  fireEvent.click(image, { detail: 1 });
  expect(image).toHaveAttribute('aria-pressed', 'true');
  await user.keyboard('{Enter}');
  expect(image).toHaveAttribute('aria-pressed', 'false');
});

it('ends panning on window blur and releases capture', async () => {
  const { user, image, pointer } = await zoomImage();
  pointer('pointerdown');
  pointer('pointermove', 140, 140);
  fireEvent.blur(window);
  expect(image).not.toHaveClass('is-panning');
  expect(image.releasePointerCapture).toHaveBeenCalledWith(1);
  await user.keyboard('{Enter}');
  expect(image).toHaveAttribute('aria-pressed', 'false');
});

it('offers bounded pan buttons, retains focus at an edge, and returns focus after zooming out', async () => {
  const { user, image } = await zoomImage();
  const left = screen.getByRole('button', { name: 'Pan left' });
  for (let i = 0; i < 4; i++) await user.click(left);
  expect(image.querySelector('img').style.transform).toBe('translate(200px, 0px) scale(2)');
  expect(left).toHaveAttribute('aria-disabled', 'true');
  expect(left).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(image.querySelector('img').style.transform).toBe('translate(200px, 0px) scale(2)');
  for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'Pan up' }));
  expect(image.querySelector('img').style.transform).toBe('translate(200px, 150px) scale(2)');
  for (let i = 0; i < 6; i++) await user.click(screen.getByRole('button', { name: 'Pan right' }));
  for (let i = 0; i < 4; i++) await user.click(screen.getByRole('button', { name: 'Pan down' }));
  expect(image.querySelector('img').style.transform).toBe('translate(-200px, -150px) scale(2)');
  expect(screen.getByRole('button', { name: 'Pan right' })).toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByRole('button', { name: 'Pan down' })).toHaveAttribute('aria-disabled', 'true');
  await user.click(screen.getByRole('button', { name: 'Zoom out' }));
  expect(image).toHaveFocus();
  expect(image).toHaveAttribute('aria-pressed', 'false');
  expect(screen.queryByRole('group', { name: 'Image panning' })).not.toBeInTheDocument();
});

it('pans on arrow keys, preserves modified keys, and clamps after a resize', async () => {
  const { user, image } = await zoomImage();
  await user.keyboard('{ArrowRight}{ArrowDown}');
  expect(image.querySelector('img').style.transform).toBe('translate(-80px, -80px) scale(2)');
  await user.keyboard('{Control>}{ArrowLeft}{/Control}');
  expect(image.querySelector('img').style.transform).toBe('translate(-80px, -80px) scale(2)');
  vi.mocked(image.getBoundingClientRect).mockReturnValue({ width: 100, height: 100 });
  fireEvent.resize(window);
  expect(image.querySelector('img').style.transform).toBe('translate(-50px, -50px) scale(2)');
});

it('resets zoom and dragging when a slide becomes inactive', async () => {
  const { image, pointer, rerender, props } = await zoomImage();
  pointer('pointerdown');
  pointer('pointermove', 140, 140);
  rerender(<GalleryImage {...props} active={false} />);
  expect(image).not.toHaveClass('is-panning', 'is-zoomed');
  expect(image.releasePointerCapture).toHaveBeenCalledWith(1);
  rerender(<GalleryImage {...props} />);
  expect(image).toHaveAttribute('aria-pressed', 'false');
});
