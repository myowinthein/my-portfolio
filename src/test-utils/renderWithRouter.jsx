import { render } from '@testing-library/react';
import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime';
import { vi } from 'vitest';

export function renderWithRouter(component, initialQuery = {}) {
  const history = [initialQuery];
  let historyIndex = 0;
  let view;
  const router = {
    route: '/', pathname: '/', asPath: '/', query: initialQuery, isReady: true,
    push: vi.fn(), replace: vi.fn(), back: vi.fn(), forward: vi.fn(),
    prefetch: vi.fn().mockResolvedValue(undefined),
  };
  const tree = () => <RouterContext.Provider value={{ ...router }}>{component}</RouterContext.Provider>;
  const update = (query) => {
    router.query = query;
    router.asPath = `/?${new URLSearchParams(query)}`;
    view.rerender(tree());
  };
  const queryFrom = (url) => typeof url === 'string'
    ? Object.fromEntries(new URL(url, 'http://localhost').searchParams)
    : url.query;

  router.push.mockImplementation(async (url) => {
    const query = queryFrom(url);
    history.splice(historyIndex + 1);
    history.push(query);
    historyIndex += 1;
    update(query);
    return true;
  });
  router.replace.mockImplementation(async (url) => {
    history[historyIndex] = queryFrom(url);
    update(history[historyIndex]);
    return true;
  });
  router.back.mockImplementation(() => {
    historyIndex = Math.max(0, historyIndex - 1);
    update(history[historyIndex]);
  });
  router.forward.mockImplementation(() => {
    historyIndex = Math.min(history.length - 1, historyIndex + 1);
    update(history[historyIndex]);
  });

  view = render(tree());
  return { ...view, router };
}
