import React, { forwardRef, useImperativeHandle } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PortfolioModal from './PortfolioModal';

const slider = vi.hoisted(() => ({ props: null, goTo: vi.fn() }));
vi.mock('@rcaferati/react-awesome-slider', () => ({
  default: forwardRef(function Slider(props, ref) {
    slider.props = props;
    useImperativeHandle(ref, () => ({ goTo: slider.goTo }));
    return <div>{props.children}</div>;
  }),
}));

const project = {
  product: 'Gallery project', company: 'Company', role: 'Engineer',
  description: ['Overview paragraph.', 'Contribution paragraph.'],
  media: [{ type: 'video', url: '/one.mp4' }, { type: 'video', url: '/two.mp4' },
    { type: 'image', url: '/three.webp' }, { type: 'image', url: '/four.webp' }],
};

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); slider.goTo.mockReset(); });

describe('project gallery interactions', () => {
  it('pauses outgoing audio at transition start and starts only the incoming video, muted, at the end', () => {
    vi.useFakeTimers();
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play');
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause');
    render(<PortfolioModal modalProject={project} setGetModal={vi.fn()} />);
    const [first, second] = document.querySelectorAll('video');
    first.muted = false;
    first.currentTime = 12;
    play.mockClear();
    act(() => slider.props.onTransitionStart());
    expect(pause.mock.contexts).toContain(first);
    expect(first.currentTime).toBe(0);
    act(() => vi.advanceTimersByTime(650));
    expect(play).not.toHaveBeenCalled();
    act(() => slider.props.onTransitionEnd({ currentIndex: 1 }));
    expect(play.mock.contexts).toEqual([second]);
    expect(second.muted).toBe(true);
    act(() => slider.props.onTransitionStart());
    act(() => slider.props.onTransitionEnd({ currentIndex: 2 }));
    expect(play).toHaveBeenCalledTimes(1);
    expect(pause.mock.contexts).toContain(second);
  });

  it('keeps the selected slide and control focus when navigating the expanded gallery and returning', async () => {
    const user = userEvent.setup();
    const close = vi.fn();
    render(<PortfolioModal modalProject={project} setGetModal={close} />);
    act(() => slider.props.onTransitionStart());
    act(() => slider.props.onTransitionEnd({ currentIndex: 2 }));
    await user.click(screen.getAllByRole('button', { name: 'Enlarge image' })[0]);
    expect(screen.getByRole('button', { name: 'Close image' })).toHaveFocus();
    const next = screen.getByRole('button', { name: 'next' });
    await user.click(next);
    expect(slider.goTo).toHaveBeenLastCalledWith({ index: 3, direction: true });
    act(() => slider.props.onTransitionStart());
    act(() => slider.props.onTransitionEnd({ currentIndex: 3 }));
    expect(next).toHaveFocus();
    expect(screen.getByText('4 / 4')).toBeInTheDocument();
    await user.keyboard('{ArrowRight}');
    expect(slider.goTo).toHaveBeenLastCalledWith({ index: 0, direction: true });
    await user.keyboard('{Escape}');
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Enlarge image' })[1]).toHaveFocus();
    expect(screen.getByText('4 / 4')).toBeInTheDocument();
    expect(close).not.toHaveBeenCalled();
  });

  it('zooms an expanded image, pans within its bounds, and resets zoom on return', async () => {
    const user = userEvent.setup();
    render(<PortfolioModal modalProject={{ ...project, media: [project.media[2]] }} setGetModal={vi.fn()} />);
    const image = screen.getByRole('button', { name: 'Enlarge image' });
    await user.click(image);
    await user.click(image);
    expect(image).toHaveAttribute('aria-pressed', 'true');
    expect(image.querySelector('img').style.transform).toContain('scale(2)');
    vi.spyOn(image, 'getBoundingClientRect').mockReturnValue({ width: 400, height: 300 });
    image.setPointerCapture = vi.fn();
    image.hasPointerCapture = vi.fn(() => true);
    image.releasePointerCapture = vi.fn();
    // jsdom lacks PointerEvent, so provide the pointer coordinates explicitly.
    const pointer = (type, x, y) => {
      const event = new Event(type, { bubbles: true });
      Object.assign(event, { pointerId: 1, button: 0, clientX: x, clientY: y });
      fireEvent(image, event);
    };
    pointer('pointerdown', 200, 150);
    pointer('pointermove', 1000, 1000);
    expect(image.querySelector('img').style.transform).toBe('translate(200px, 150px) scale(2)');
    pointer('pointerup', 1000, 1000);
    fireEvent.click(image); // suppress the click generated after dragging
    expect(image).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard('{Escape}');
    await user.click(image);
    expect(image).toHaveAttribute('aria-pressed', 'false');
  });
});
