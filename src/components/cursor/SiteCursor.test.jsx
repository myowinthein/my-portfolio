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
  it('shows the halo only after pointer movement and hides it on blur and unmount', () => {
    const { unmount } = render(<SiteCursor />);
    expect(document.documentElement).not.toHaveClass('has-cursor-halo');
    fireEvent.pointerMove(document.body);
    expect(document.documentElement).toHaveClass('has-cursor-halo');
    fireEvent.blur(window);
    expect(document.documentElement).not.toHaveClass('has-cursor-halo');
    fireEvent.pointerMove(document.body);
    unmount();
    expect(document.documentElement).not.toHaveClass('has-cursor-halo');
  });

  it('does not rewrite root classes during movement within the same cursor mode', () => {
    render(<><SiteCursor /><button>Control</button></>);
    const root = document.documentElement;
    const observer = new MutationObserver(() => {});
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    try {
      fireEvent.pointerMove(document.body);
      expect(root).toHaveClass('has-cursor-halo');
      observer.takeRecords();
      fireEvent.pointerMove(document.body);
      fireEvent.pointerOver(document.body);
      expect(observer.takeRecords()).toHaveLength(0);

      fireEvent.pointerOver(screen.getByText('Control'));
      expect(root).not.toHaveClass('has-cursor-halo');
      observer.takeRecords();
      fireEvent.pointerMove(screen.getByText('Control'));
      fireEvent.pointerOver(screen.getByText('Control'));
      expect(observer.takeRecords()).toHaveLength(0);
    } finally {
      observer.disconnect();
    }
  });

  it('hides the halo over controls, text and image zoom, including newly mounted content', () => {
    const { rerender } = render(<SiteCursor />);
    fireEvent.pointerMove(document.body);
    rerender(<><SiteCursor /><div className="blog-excerpt">Article</div><input aria-label="Name" />
      <button className="portfolio-image-preview">Enlarge image</button><button>Close article</button></>);
    const targets = [
      screen.getByText('Article'),
      screen.getByRole('textbox'),
      screen.getByText('Enlarge image'),
      screen.getByText('Close article'),
    ];
    for (const target of targets) {
      fireEvent.pointerOver(target);
      expect(document.documentElement).not.toHaveClass('has-cursor-halo');
      fireEvent.pointerOver(document.body);
      expect(document.documentElement).toHaveClass('has-cursor-halo');
    }
  });

  it('hides the halo while text selection is dragged beyond the article', () => {
    render(<><SiteCursor /><div className="blog-excerpt">Article</div><button>Outside</button></>);
    fireEvent.pointerDown(screen.getByText('Article'));
    expect(document.documentElement).toHaveClass('has-native-text-drag');
    fireEvent.pointerMove(screen.getByText('Outside'));
    expect(document.documentElement).not.toHaveClass('has-cursor-halo');
    fireEvent.pointerUp(screen.getByText('Outside'));
    expect(document.documentElement).not.toHaveClass('has-native-text-drag');
    expect(document.documentElement).not.toHaveClass('has-cursor-halo');
    fireEvent.pointerMove(document.body);
    expect(document.documentElement).toHaveClass('has-cursor-halo');
  });

  it('stops halo animation when motion or pointer preferences change', () => {
    render(<SiteCursor />);
    fireEvent.pointerMove(document.body);
    act(() => reducedMotion.change(true));
    expect(screen.queryByTestId('cursor-engine')).not.toBeInTheDocument();
    expect(document.documentElement).not.toHaveClass('has-cursor-halo');
    act(() => reducedMotion.change(false));
    expect(screen.getByTestId('cursor-engine')).toBeInTheDocument();
    fireEvent.pointerMove(document.body);
    act(() => finePointer.change(false));
    expect(screen.queryByTestId('cursor-engine')).not.toBeInTheDocument();
    expect(document.documentElement).not.toHaveClass('has-cursor-halo');
  });

  it('keeps the native cursor from the start with reduced motion or a coarse pointer', () => {
    reducedMotion.matches = true;
    const { unmount } = render(<SiteCursor />);
    fireEvent.pointerMove(document.body);
    expect(screen.queryByTestId('cursor-engine')).not.toBeInTheDocument();
    expect(document.documentElement).not.toHaveClass('has-cursor-halo');
    unmount();
    reducedMotion.matches = false;
    finePointer.matches = false;
    render(<SiteCursor />);
    fireEvent.pointerMove(document.body);
    expect(screen.queryByTestId('cursor-engine')).not.toBeInTheDocument();
    expect(document.documentElement).not.toHaveClass('has-cursor-halo');
  });
});
