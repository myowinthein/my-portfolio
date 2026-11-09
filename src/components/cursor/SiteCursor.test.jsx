import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SiteCursor from './SiteCursor';

vi.mock('react-animated-cursor', () => ({
  default: () => <div data-testid="cursor-engine" />,
}));

let finePointer;
let reducedMotion;

function mediaQuery(matches) {
  const listeners = new Set();
  return {
    matches,
    addEventListener: (_event, listener) => listeners.add(listener),
    removeEventListener: (_event, listener) => listeners.delete(listener),
    change(matches) {
      this.matches = matches;
      listeners.forEach(listener => listener());
    },
  };
}

beforeEach(() => {
  finePointer = mediaQuery(true);
  reducedMotion = mediaQuery(false);
  vi.stubGlobal('matchMedia', query => query.includes('reduced-motion') ? reducedMotion : finePointer);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('SiteCursor', () => {
  it('uses the native cursor until a mouse enters and restores it on blur and unmount', () => {
    const { unmount } = render(<SiteCursor />);
    expect(document.documentElement).not.toHaveClass('has-custom-cursor');
    fireEvent.pointerMove(document.body);
    expect(document.documentElement).toHaveClass('has-custom-cursor');
    fireEvent.blur(window);
    expect(document.documentElement).not.toHaveClass('has-custom-cursor');
    fireEvent.pointerMove(document.body);
    unmount();
    expect(document.documentElement).not.toHaveClass('has-custom-cursor');
  });

  it('uses native cursors for reading, editing and image zoom, including newly mounted content', () => {
    const { rerender } = render(<SiteCursor />);
    fireEvent.pointerMove(document.body);
    rerender(<><SiteCursor /><div className="blog-excerpt">Article</div><input aria-label="Name" />
      <button className="portfolio-image-preview">Enlarge image</button><button>Close article</button></>);
    for (const target of [screen.getByText('Article'), screen.getByRole('textbox'), screen.getByText('Enlarge image')]) {
      fireEvent.pointerOver(target);
      expect(document.documentElement).not.toHaveClass('has-custom-cursor');
      fireEvent.pointerOver(screen.getByText('Close article'));
      expect(document.documentElement).toHaveClass('has-custom-cursor');
    }
  });

  it('keeps native text selection while dragging beyond the article', () => {
    render(<><SiteCursor /><div className="blog-excerpt">Article</div><button>Outside</button></>);
    fireEvent.pointerDown(screen.getByText('Article'));
    fireEvent.pointerMove(screen.getByText('Outside'));
    expect(document.documentElement).not.toHaveClass('has-custom-cursor');
    fireEvent.pointerUp(screen.getByText('Outside'));
    expect(document.documentElement).toHaveClass('has-custom-cursor');
  });

  it('stops animation and restores the native cursor when motion or pointer preferences change', () => {
    render(<SiteCursor />);
    fireEvent.pointerMove(document.body);
    act(() => reducedMotion.change(true));
    expect(screen.queryByTestId('cursor-engine')).not.toBeInTheDocument();
    expect(document.documentElement).not.toHaveClass('has-custom-cursor');
    act(() => reducedMotion.change(false));
    expect(screen.getByTestId('cursor-engine')).toBeInTheDocument();
    fireEvent.pointerMove(document.body);
    act(() => finePointer.change(false));
    expect(screen.queryByTestId('cursor-engine')).not.toBeInTheDocument();
    expect(document.documentElement).not.toHaveClass('has-custom-cursor');
  });

  it('keeps the native cursor from the start with reduced motion or a coarse pointer', () => {
    reducedMotion.matches = true;
    const { unmount } = render(<SiteCursor />);
    fireEvent.pointerMove(document.body);
    expect(screen.queryByTestId('cursor-engine')).not.toBeInTheDocument();
    expect(document.documentElement).not.toHaveClass('has-custom-cursor');
    unmount();
    reducedMotion.matches = false;
    finePointer.matches = false;
    render(<SiteCursor />);
    fireEvent.pointerMove(document.body);
    expect(screen.queryByTestId('cursor-engine')).not.toBeInTheDocument();
    expect(document.documentElement).not.toHaveClass('has-custom-cursor');
  });
});
