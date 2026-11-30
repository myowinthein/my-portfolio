import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import useAllBlogData from './AllBlogData';

const jsonResponse = (data) => ({ ok: true, json: () => Promise.resolve(data) });

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('useAllBlogData', () => {
  it('parses a successful feed response into display-ready blog items', async () => {
    fetch.mockResolvedValueOnce(jsonResponse({
      items: [{
        guid: 'post-1',
        title: 'My Post',
        author: 'Martin',
        pubDate: '2026-03-05 12:00:00',
        categories: ['Backend', 'AWS'],
        thumbnail: '',
        description: '<p>Hello world</p>',
      }],
    }));

    const { result } = renderHook(() => useAllBlogData());
    expect(result.current.isLoading).toBe(true);
    expect(fetch).toHaveBeenCalledWith('/api/writing', { signal: expect.any(AbortSignal) });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.blogsData).toHaveLength(1);
    const post = result.current.blogsData[0];
    expect(post.id).toBe('post-1');
    expect(post.link).toBe('post-1');
    expect(post.title).toBe('My Post');
    expect(post.tags).toEqual(['Backend', 'AWS']);
    expect(post.date).toBe('5 Mar 2026, 12:00 PM');
    expect(post.description).toBe('<p>Hello world</p>');
    expect(post.preview).toBe('Hello world');
  });

  it('passes description through raw, including any tracking pixel', async () => {
    // Stripping happens downstream in Blog.jsx's DOM-based effect, not here —
    // keeping a single place responsible for it instead of duplicating the check.
    fetch.mockResolvedValueOnce(jsonResponse({
      items: [{
        guid: 'post-raw',
        title: 'Raw Description',
        author: 'Martin',
        pubDate: '2026-03-05 12:00:00',
        categories: [],
        thumbnail: '',
        description: '<p>Hello</p><img src="https://medium.com/_/stat?x=1">',
      }],
    }));

    const { result } = renderHook(() => useAllBlogData());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.blogsData[0].description).toBe(
      '<p>Hello</p><img src="https://medium.com/_/stat?x=1">'
    );
  });

  it('falls back to extracting an <img> src from the description when there is no thumbnail', async () => {
    fetch.mockResolvedValueOnce(jsonResponse({
      items: [{
        guid: 'post-2',
        title: 'No Thumbnail',
        author: 'Martin',
        pubDate: '2026-03-05 12:00:00',
        categories: [],
        thumbnail: '',
        description: '<img src="https://cdn.example.com/cover.png">body text',
      }],
    }));

    const { result } = renderHook(() => useAllBlogData());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.blogsData[0].img).toBe('https://cdn.example.com/cover.png');
  });

  it('uses the thumbnail field when present, without touching the description', async () => {
    fetch.mockResolvedValueOnce(jsonResponse({
      items: [{
        guid: 'post-3',
        title: 'Has Thumbnail',
        author: 'Martin',
        pubDate: '2026-03-05 12:00:00',
        categories: [],
        thumbnail: 'https://cdn.example.com/thumb.png',
        description: 'plain text, no markup',
      }],
    }));

    const { result } = renderHook(() => useAllBlogData());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.blogsData[0].img).toBe('https://cdn.example.com/thumb.png');
  });

  it('truncates the preview to 200 characters of plain text', async () => {
    const longText = 'a'.repeat(300);
    fetch.mockResolvedValueOnce(jsonResponse({
      items: [{
        guid: 'post-4',
        title: 'Long Post',
        author: 'Martin',
        pubDate: '2026-03-05 12:00:00',
        categories: [],
        thumbnail: '',
        description: `<p>${longText}</p>`,
      }],
    }));

    const { result } = renderHook(() => useAllBlogData());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.blogsData[0].preview).toHaveLength(200);
  });

  it('records an error and stops loading when the response has no items', async () => {
    fetch.mockResolvedValueOnce(jsonResponse({}));

    const { result } = renderHook(() => useAllBlogData());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.blogsData).toEqual([]);
    expect(result.current.hasError).toBe(true);
  });

  it('records an error and stops loading when an individual item is malformed', async () => {
    // Regression test for the missing .catch(): a malformed item (no
    // description here) throws inside the map callback, which used to
    // become an unhandled rejection that left isLoading stuck true forever.
    fetch.mockResolvedValueOnce(jsonResponse({
      items: [{
        guid: 'post-broken',
        title: 'Broken Post',
        author: 'Martin',
        pubDate: '2026-03-05 12:00:00',
        categories: [],
        thumbnail: '',
        description: undefined,
      }],
    }));

    const { result } = renderHook(() => useAllBlogData());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.hasError).toBe(true);
  });

  it('records an error when the writing endpoint returns an HTTP error', async () => {
    fetch.mockResolvedValueOnce({ ok: false, status: 502 });

    const { result } = renderHook(() => useAllBlogData());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.blogsData).toEqual([]);
    expect(result.current.hasError).toBe(true);
  });

  it('does not record an error when the fetch is aborted', async () => {
    const abortError = new Error('aborted');
    abortError.name = 'AbortError';
    fetch.mockRejectedValueOnce(abortError);

    const { result } = renderHook(() => useAllBlogData());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.blogsData).toEqual([]);
    expect(result.current.hasError).toBe(false);
  });

  it('aborts the in-flight request on unmount', () => {
    const abortSpy = vi.spyOn(AbortController.prototype, 'abort');
    fetch.mockReturnValueOnce(new Promise(() => {}));

    const { unmount } = renderHook(() => useAllBlogData());
    unmount();

    expect(abortSpy).toHaveBeenCalled();
    abortSpy.mockRestore();
  });

  it('uses the opening subtitle without including later body text or cross-links', async () => {
    fetch.mockResolvedValueOnce(jsonResponse({ items: [{
      guid: 'formatted', title: 'Formatted', categories: [],
      description: '<h4>Intro &amp; <em>scope</em></h4><p>Read <strong>this</strong>.</p><p>Next<br>line &lt;example&gt;.</p>',
    }] }));
    const { result } = renderHook(() => useAllBlogData());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.blogsData[0].preview).toBe('Intro & scope');
  });

  it('preserves the publication instant when the feed includes a timezone offset', async () => {
    fetch.mockResolvedValueOnce(jsonResponse({ items: [{
      guid: 'zoned', pubDate: '2026-03-05T12:00:00+07:00', description: '<p>Body</p>',
    }] }));
    const { result } = renderHook(() => useAllBlogData());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.blogsData[0].dateTime).toBe('2026-03-05T05:00:00.000Z');
  });

  it('recovers from a failed request through retry', async () => {
    fetch.mockRejectedValueOnce(new Error('offline'));
    fetch.mockResolvedValueOnce(jsonResponse({ items: [{ guid: 'retried', description: 'Recovered' }] }));
    const { result } = renderHook(() => useAllBlogData());
    await waitFor(() => expect(result.current.hasError).toBe(true));
    expect(result.current.isLoading).toBe(false);
    act(() => result.current.retryBlogs());
    await waitFor(() => expect(result.current.blogsData[0]?.id).toBe('retried'));
    expect(result.current.hasError).toBe(false);
    expect(result.current.isLoading).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('ignores a stale response when retry starts a newer request', async () => {
    let finishOldRequest;
    fetch.mockReturnValueOnce(new Promise((resolve) => { finishOldRequest = resolve; }));
    fetch.mockResolvedValueOnce(jsonResponse({ items: [{ guid: 'new', description: 'Latest' }] }));
    const { result } = renderHook(() => useAllBlogData());
    const oldSignal = fetch.mock.calls[0][1].signal;
    act(() => result.current.retryBlogs());
    await waitFor(() => expect(result.current.blogsData[0]?.id).toBe('new'));
    expect(oldSignal.aborted).toBe(true);
    await act(async () => {
      finishOldRequest(jsonResponse({ items: [{ guid: 'old', description: 'Stale' }] }));
    });
    expect(result.current.blogsData[0].id).toBe('new');
  });

  it('handleBlogsData selects the matching post and opens the modal', async () => {
    fetch.mockResolvedValueOnce(jsonResponse({
      items: [{
        guid: 'post-4',
        title: 'First article',
        description: 'First article excerpt',
      }, {
        guid: 'post-5',
        title: 'Selectable',
        author: 'Martin',
        pubDate: '2026-03-05 12:00:00',
        categories: [],
        thumbnail: '',
        description: 'text',
      }],
    }));

    const { result } = renderHook(() => useAllBlogData());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.handleBlogsData('post-5'));

    expect(result.current.isOpen).toBe(true);
    expect(result.current.singleData).toMatchObject({ id: 'post-5', title: 'Selectable' });
  });
});

describe('feed freshness', () => {
  const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
  const feed = (id, expiresAt) => jsonResponse({
    items: [{ guid: id, title: id, description: '<p>Article</p>' }],
    ...(expiresAt === undefined ? {} : { expiresAt }),
  });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-06T00:00:00Z'));
  });

  it('waits for Writing, reuses fresh data on return, and refreshes stale data on return', async () => {
    fetch.mockResolvedValueOnce(feed('old'));
    fetch.mockResolvedValueOnce(feed('new'));
    const { result, rerender } = renderHook(({ enabled }) => useAllBlogData({ enabled }), { initialProps: { enabled: false } });
    expect(fetch).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    await act(async () => { rerender({ enabled: true }); });
    expect(result.current.blogsData[0].id).toBe('old');
    act(() => rerender({ enabled: false }));
    expect(vi.getTimerCount()).toBe(0);
    await act(async () => { rerender({ enabled: true }); });
    expect(fetch).toHaveBeenCalledTimes(1);
    act(() => rerender({ enabled: false }));
    await act(async () => { await vi.advanceTimersByTimeAsync(SIX_HOURS_MS); });
    act(() => window.dispatchEvent(new Event('focus')));
    expect(fetch).toHaveBeenCalledTimes(1);
    await act(async () => { rerender({ enabled: true }); });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(result.current.blogsData[0].id).toBe('new');
  });

  it('aborts a pending request on leaving Writing and ignores its late response', async () => {
    let finish;
    fetch.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    fetch.mockResolvedValueOnce(feed('new'));
    const { result, rerender } = renderHook(({ enabled }) => useAllBlogData({ enabled }), { initialProps: { enabled: true } });
    const signal = fetch.mock.calls[0][1].signal;
    act(() => rerender({ enabled: false }));
    expect(signal.aborted).toBe(true);
    await act(async () => { rerender({ enabled: true }); });
    expect(result.current.blogsData[0].id).toBe('new');
    await act(async () => { finish(feed('old')); });
    expect(result.current.blogsData[0].id).toBe('new');
  });

  it.each([
    ['the response headers', pending => fetch.mockReturnValueOnce(pending)],
    ['the response body', pending => fetch.mockResolvedValueOnce({ ok: true, json: () => pending })],
  ])('makes retry available when waiting for %s times out', async (_, stall) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    stall(new Promise(() => {}));
    fetch.mockResolvedValueOnce(feed('recovered'));
    const { result } = renderHook(() => useAllBlogData());
    const signal = fetch.mock.calls[0][1].signal;

    await act(async () => { await vi.advanceTimersByTimeAsync(14_999); });
    expect(result.current.isLoading).toBe(true);
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(signal.aborted).toBe(true);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.hasError).toBe(true);

    await act(async () => { result.current.retryBlogs(); });
    expect(result.current.blogsData[0]?.id).toBe('recovered');
    expect(result.current.hasError).toBe(false);
  });

  it('keeps fresh data on focus and shares one stale refresh across return events', async () => {
    fetch.mockResolvedValueOnce(feed('old'));
    let finishRefresh;
    fetch.mockReturnValueOnce(new Promise(resolve => { finishRefresh = resolve; }));
    const { result } = renderHook(() => useAllBlogData());
    await act(async () => {});

    act(() => window.dispatchEvent(new Event('focus')));
    expect(fetch).toHaveBeenCalledTimes(1);
    vi.setSystemTime(Date.now() + SIX_HOURS_MS);
    act(() => {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('online'));
    });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.blogsData[0].id).toBe('old');

    await act(async () => { finishRefresh(feed('new')); });
    expect(result.current.blogsData[0].id).toBe('new');
  });

  it.each([
    ['a nearly expired CDN response', 5 * 60 * 1000, 5 * 60 * 1000],
    ['a stale CDN response', -1000, 60 * 1000],
    ['an excessively distant expiry', 12 * 60 * 60 * 1000, SIX_HOURS_MS],
  ])('schedules a bounded refresh for %s', async (_, expiresIn, refreshIn) => {
    fetch.mockResolvedValueOnce(feed('old', Date.now() + expiresIn));
    fetch.mockResolvedValueOnce(feed('new'));
    const { result } = renderHook(() => useAllBlogData());
    await act(async () => {});

    await act(async () => { await vi.advanceTimersByTimeAsync(refreshIn - 1); });
    expect(fetch).toHaveBeenCalledTimes(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(result.current.blogsData[0].id).toBe('new');
  });

  it('defers hidden-page refresh until the page becomes visible', async () => {
    fetch.mockResolvedValueOnce(feed('old'));
    fetch.mockResolvedValueOnce(feed('new'));
    const { result } = renderHook(() => useAllBlogData());
    await act(async () => {});
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');

    await act(async () => { await vi.advanceTimersByTimeAsync(SIX_HOURS_MS); });
    act(() => window.dispatchEvent(new Event('focus')));
    expect(fetch).toHaveBeenCalledTimes(1);
    visibility.mockReturnValue('visible');
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(result.current.blogsData[0].id).toBe('new');
  });

  it('keeps articles and an open dialog during a failed refresh, with a retry cooldown', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetch.mockResolvedValueOnce(feed('old'));
    fetch.mockRejectedValueOnce(new Error('Offline'));
    fetch.mockResolvedValueOnce(feed('new'));
    const { result } = renderHook(() => useAllBlogData());
    await act(async () => {});
    act(() => result.current.handleBlogsData('old'));

    await act(async () => { await vi.advanceTimersByTimeAsync(SIX_HOURS_MS); });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(result.current.blogsData[0].id).toBe('old');
    expect(result.current.hasError).toBe(false);
    expect(result.current.isLoading).toBe(false);
    act(() => {
      window.dispatchEvent(new Event('focus'));
      window.dispatchEvent(new Event('online'));
    });
    expect(fetch).toHaveBeenCalledTimes(2);

    await act(async () => { await vi.advanceTimersByTimeAsync(60 * 1000); });
    expect(result.current.blogsData[0].id).toBe('new');
    expect(result.current.isOpen).toBe(true);
    expect(result.current.singleData.id).toBe('old');
  });

  it('removes refresh timers and listeners on unmount', async () => {
    fetch.mockResolvedValueOnce(feed('old'));
    const { unmount } = renderHook(() => useAllBlogData());
    await act(async () => {});
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    unmount();
    expect(vi.getTimerCount()).toBe(0);

    vi.setSystemTime(Date.now() + SIX_HOURS_MS);
    act(() => {
      window.dispatchEvent(new Event('focus'));
      window.dispatchEvent(new Event('online'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
