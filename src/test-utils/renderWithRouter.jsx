import { render } from '@testing-library/react';
import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime';
import { vi } from 'vitest';

export function renderWithRouter(component, initialQuery = {}) {
  const resolve = (url) => {
    const parsed = new URL(typeof url === 'string' ? url : `${url.pathname}?${new URLSearchParams(url.query)}`, 'http://localhost');
    const query = Object.fromEntries(parsed.searchParams);
    const project = parsed.pathname.match(/^\/work\/([^/]+)$/);
    if (project) query.project = project[1];
    return { pathname: project ? '/work/[project]' : parsed.pathname, asPath: parsed.pathname + parsed.search, query };
  };
  const initial = typeof initialQuery === 'string' ? resolve(initialQuery) : { ...resolve({ pathname: '/', query: initialQuery }), query: initialQuery };
  const history = [initial];
  let historyIndex = 0;
  let view;
  const router = {
    route: '/', ...initial, isReady: true,
    push: vi.fn(), replace: vi.fn(), back: vi.fn(), forward: vi.fn(),
    prefetch: vi.fn().mockResolvedValue(undefined),
  };
  const tree = () => <RouterContext.Provider value={{ ...router }}>{component}</RouterContext.Provider>;
  const update = (location) => {
    Object.assign(router, location);
    view.rerender(tree());
  };

  router.push.mockImplementation(async (url) => {
    const location = resolve(url);
    history.splice(historyIndex + 1);
    history.push(location);
    historyIndex += 1;
    update(location);
    return true;
  });
  router.replace.mockImplementation(async (url) => {
    history[historyIndex] = resolve(url);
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
