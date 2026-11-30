import React, { forwardRef, useImperativeHandle } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PortfolioModal from './PortfolioModal';

const slider = vi.hoisted(() => ({ props: null, goTo: vi.fn(), renderIndex: null }));
vi.mock('@rcaferati/react-awesome-slider', () => ({
  default: forwardRef(function Slider(props, ref) {
    slider.props = props;
    useImperativeHandle(ref, () => ({ goTo: slider.goTo }));
    return <div>{slider.renderIndex === null ? props.children : props.children[slider.renderIndex]}</div>;
  }),
}));

const project = {
  product: 'Gallery project', company: 'Company', role: 'Engineer',
  description: ['Overview paragraph.', 'Contribution paragraph.'],
  media: [{ type: 'video', url: '/one.mp4' }, { type: 'video', url: '/two.mp4' },
    { type: 'image', url: '/three.webp' }, { type: 'image', url: '/four.webp' }],
};

let readyState;
beforeEach(() => {
  readyState = vi.spyOn(HTMLMediaElement.prototype, 'readyState', 'get').mockReturnValue(1);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  slider.goTo.mockReset();
  slider.renderIndex = null;
});

describe('project gallery interactions', () => {
  it('moves between media with Left and Right in the regular dialog without opening another project', async () => {
    const user = userEvent.setup();
    const onProjectNavigate = vi.fn();
    render(<PortfolioModal modalProject={project} setGetModal={vi.fn()} onProjectNavigate={onProjectNavigate}
      previousProject={{ slug: 'previous-project', project: { product: 'Previous example' } }}
      nextProject={{ slug: 'next-project', project: { product: 'Next example' } }} />);

    const title = screen.getByRole('heading', { name: project.product });
    expect(title).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(slider.goTo).toHaveBeenLastCalledWith({ index: 1, direction: true });
    act(() => slider.props.onTransitionEnd({ currentIndex: 1 }));
    expect(screen.getByText('2 / 4')).toBeInTheDocument();
    expect(title).toHaveFocus();

    await user.keyboard('{ArrowLeft}');
    expect(slider.goTo).toHaveBeenLastCalledWith({ index: 0, direction: false });
    expect(onProjectNavigate).not.toHaveBeenCalled();
  });

  it('leaves modified arrows and arrows owned by native controls alone', () => {
    render(<PortfolioModal modalProject={project} setGetModal={vi.fn()} />);
    expect(fireEvent.keyDown(document.activeElement, { key: 'ArrowRight', altKey: true })).toBe(true);
    expect(fireEvent.keyDown(document.querySelector('video'), { key: 'ArrowRight' })).toBe(true);
    for (const tag of ['input', 'textarea', 'select', 'div']) {
      const control = document.createElement(tag);
      if (tag === 'div') control.setAttribute('contenteditable', 'true');
      document.querySelector('.modal__body').append(control);
      expect(fireEvent.keyDown(control, { key: 'ArrowRight' })).toBe(true);
      control.remove();
    }
    expect(slider.goTo).not.toHaveBeenCalled();
  });

  it('plays the latest deliberate arrow after a transition without queuing held repeats', async () => {
    const user = userEvent.setup();
    render(<PortfolioModal modalProject={project} setGetModal={vi.fn()} />);
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(slider.goTo).toHaveBeenCalledExactlyOnceWith({ index: 1, direction: true });

    act(() => slider.props.onTransitionStart());
    await user.keyboard('{ArrowLeft}');
    fireEvent.keyDown(document.activeElement, { key: 'ArrowRight', repeat: true });
    expect(slider.goTo).toHaveBeenCalledTimes(1);

    act(() => slider.props.onTransitionEnd({ currentIndex: 1 }));
    expect(slider.goTo).toHaveBeenCalledTimes(2);
    expect(slider.goTo).toHaveBeenLastCalledWith({ index: 0, direction: false });
  });

  it('hides project navigation while media is expanded and restores it on return', async () => {
    const user = userEvent.setup();
    render(<PortfolioModal modalProject={project} setGetModal={vi.fn()}
      nextProject={{ slug: 'next-project', project: { product: 'Next example' } }} />);
    expect(screen.getByRole('link', { name: /Next project.*Next example/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Expand media' }));
    expect(screen.queryByRole('link', { name: /Next project/ })).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('link', { name: /Next project.*Next example/ })).toBeInTheDocument();
  });

  it.each([undefined, []])('omits Technology when an approved list is absent (%j)', (technologies) => {
    render(<PortfolioModal modalProject={{ ...project, technologies }} setGetModal={vi.fn()} />);
    expect(screen.queryByText('Technology')).not.toBeInTheDocument();
  });

  it('leaves videos paused with reduced motion, including metadata arrival and slide changes', () => {
    vi.useFakeTimers();
    const media = Object.assign(new EventTarget(), { matches: true });
    vi.stubGlobal('matchMedia', vi.fn(() => media));
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play');
    render(<PortfolioModal modalProject={project} setGetModal={vi.fn()} />);
    const first = document.querySelector('video');
    fireEvent.loadedMetadata(first);
    act(() => vi.advanceTimersByTime(650));
    expect(play).not.toHaveBeenCalled();

    // Visitors can still deliberately start a video with its native controls.
    first.play();
    fireEvent.play(first);
    play.mockClear();
    act(() => slider.props.onTransitionStart());
    act(() => slider.props.onTransitionEnd({ currentIndex: 1 }));
    fireEvent.loadedMetadata(document.querySelectorAll('video')[1]);
    expect(play).not.toHaveBeenCalled();
  });

  it('retries the active video 600 ms after its initial playback request is rejected', () => {
    vi.useFakeTimers();
    const media = Object.assign(new EventTarget(), { matches: false });
    vi.stubGlobal('matchMedia', vi.fn(() => media));
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValueOnce(new Error('Playback unavailable'));
    render(<PortfolioModal modalProject={project} setGetModal={vi.fn()} />);
    const active = document.querySelector('video');
    expect(play.mock.contexts).toEqual([active]);

    act(() => vi.advanceTimersByTime(599));
    expect(play).toHaveBeenCalledOnce();
    act(() => vi.advanceTimersByTime(1));
    expect(play.mock.contexts).toEqual([active, active]);
  });

  it('pauses playback and cancels its pending retry when reduced motion is enabled live', () => {
    vi.useFakeTimers();
    const media = Object.assign(new EventTarget(), { matches: false });
    const remove = vi.spyOn(media, 'removeEventListener');
    vi.stubGlobal('matchMedia', vi.fn(() => media));
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play');
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause');
    const { unmount } = render(<PortfolioModal modalProject={project} setGetModal={vi.fn()} />);
    expect(play).toHaveBeenCalled();
    play.mockClear();
    pause.mockClear();
    act(() => {
      media.matches = true;
      media.dispatchEvent(new Event('change'));
    });
    expect(pause).toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(650));
    expect(play).not.toHaveBeenCalled();
    unmount();
    expect(remove).toHaveBeenCalledWith('change', expect.any(Function));
  });

  it('pauses outgoing audio at transition start and starts only the incoming video, muted, at the end', () => {
    vi.useFakeTimers();
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play');
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause');
    render(<PortfolioModal modalProject={project} setGetModal={vi.fn()} />);
    const [first, second] = document.querySelectorAll('video');
    first.muted = false;
    first.currentTime = 12;
    Object.defineProperty(first, 'paused', { configurable: true, value: false });
    play.mockClear();
    act(() => slider.props.onTransitionStart());
    expect(pause.mock.contexts).toContain(first);
    expect(first.currentTime).toBe(12);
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
    await user.click(screen.getByRole('button', { name: 'Expand media' }));
    expect(screen.getByRole('button', { name: 'Close media' })).toHaveFocus();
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
    expect(screen.getByRole('button', { name: 'Expand media' })).toHaveFocus();
    expect(screen.getByText('4 / 4')).toBeInTheDocument();
    expect(close).not.toHaveBeenCalled();
  });

  it('respects a manual pause before the initial playback retry', () => {
    vi.useFakeTimers();
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play');
    render(<PortfolioModal modalProject={project} setGetModal={vi.fn()} />);
    fireEvent.pause(document.querySelector('video'));
    play.mockClear();
    act(() => vi.advanceTimersByTime(650));
    expect(play).not.toHaveBeenCalled();
  });

  it('restores video state after its slide unmounts, including a manual pause and delayed metadata', async () => {
    const user = userEvent.setup();
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play');
    slider.renderIndex = 0;
    render(<PortfolioModal modalProject={project} setGetModal={vi.fn()} />);
    const first = document.querySelector('video');
    first.currentTime = 12;
    first.muted = false;
    first.volume = 0.4;
    first.playbackRate = 1.5;
    Object.defineProperty(first, 'paused', { configurable: true, value: false });
    act(() => slider.props.onTransitionStart());
    slider.renderIndex = 1;
    act(() => slider.props.onTransitionEnd({ currentIndex: 1 }));
    expect(first).not.toBeInTheDocument();

    const second = document.querySelector('video');
    second.currentTime = 8;
    fireEvent.pause(second);
    act(() => slider.props.onTransitionStart());
    readyState.mockReturnValue(0);
    slider.renderIndex = 0;
    play.mockClear();
    act(() => slider.props.onTransitionEnd({ currentIndex: 0 }));
    const resumed = document.querySelector('video');
    fireEvent.volumeChange(resumed);
    expect(play).not.toHaveBeenCalled();
    readyState.mockReturnValue(1);
    fireEvent.loadedMetadata(resumed);
    expect(resumed.currentTime).toBe(12);
    expect(resumed.muted).toBe(false);
    expect(resumed.volume).toBe(0.4);
    expect(resumed.playbackRate).toBe(1.5);
    expect(play.mock.contexts).toEqual([resumed]);

    await user.click(screen.getByRole('button', { name: 'Expand media' }));
    expect(screen.getByRole('button', { name: 'Collapse media' })).toBeInTheDocument();
    expect(document.querySelector('video')).toBe(resumed);
    await user.click(screen.getByRole('button', { name: 'Collapse media' }));
    expect(resumed.currentTime).toBe(12);
    expect(play).toHaveBeenCalledTimes(1);

    Object.defineProperty(resumed, 'paused', { configurable: true, value: false });
    act(() => slider.props.onTransitionStart());
    slider.renderIndex = 1;
    play.mockClear();
    act(() => slider.props.onTransitionEnd({ currentIndex: 1 }));
    expect(document.querySelector('video').currentTime).toBe(8);
    expect(play).not.toHaveBeenCalled();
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
    fireEvent.click(image, { detail: 1 }); // suppress the click generated after dragging
    expect(image).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard('{Escape}');
    await user.click(image);
    expect(image).toHaveAttribute('aria-pressed', 'false');
  });

  it('keeps arrow navigation working when the focused image unmounts after zooming out', async () => {
    const user = userEvent.setup();
    slider.renderIndex = 0;
    render(<PortfolioModal modalProject={{ ...project, media: [project.media[2], project.media[3], project.media[0]] }} setGetModal={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Expand media' }));
    const image = screen.getByRole('button', { name: 'Enlarge image' });
    await user.click(image);
    screen.getByRole('button', { name: 'Zoom out' }).focus();
    await user.keyboard('{Enter}');
    expect(image).toHaveFocus();
    expect(image).toHaveAttribute('aria-pressed', 'false');

    await user.keyboard('{ArrowRight}');
    expect(slider.goTo).toHaveBeenLastCalledWith({ index: 1, direction: true });
    act(() => slider.props.onTransitionStart());
    slider.renderIndex = 1;
    act(() => slider.props.onTransitionEnd({ currentIndex: 1 }));
    expect(image).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'next' })).toHaveFocus();

    await user.keyboard('{ArrowRight}');
    expect(slider.goTo).toHaveBeenLastCalledWith({ index: 2, direction: true });
  });

  it('pans with arrow keys on a zoomed image instead of changing the slide', async () => {
    const user = userEvent.setup();
    render(<PortfolioModal modalProject={{ ...project, media: [project.media[2], project.media[3]] }} setGetModal={vi.fn()} />);
    const image = screen.getAllByRole('button', { name: 'Enlarge image' })[0];
    await user.click(image);
    vi.spyOn(image, 'getBoundingClientRect').mockReturnValue({ width: 400, height: 300 });
    await user.click(image);
    image.focus();
    await user.keyboard('{ArrowRight}{ArrowDown}');
    expect(image.querySelector('img').style.transform).toBe('translate(-80px, -80px) scale(2)');
    expect(slider.goTo).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Pan left' }));
    await user.keyboard('{ArrowLeft}');
    expect(image.querySelector('img').style.transform).toBe('translate(80px, -80px) scale(2)');
    expect(slider.goTo).not.toHaveBeenCalled();
    screen.getByRole('button', { name: 'next' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(slider.goTo).toHaveBeenCalledWith({ index: 1, direction: true });
  });
});
