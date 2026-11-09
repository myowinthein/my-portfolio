import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import useAllBlogData from './AllBlogData';

const jsonResponse = (data) => ({ ok: true, json: () => Promise.resolve(data) });

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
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
    expect(post.tag).toBe('Backend, AWS');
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

  it('records an error and stops loading when the fetch rejects', async () => {
    fetch.mockRejectedValueOnce(new Error('network down'));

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
    await waitFor(() => expect(result.current.blogsData).toEqual([]));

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

  it('keeps up to four distinct Medium tags in feed order for each card', async () => {
    const categories = [
      ['study-abroad', 'self-improvement', 'study-abroad', '', 'ielts', 'english-learning', 'test-preparation'],
      ['myopia', 'screentime', 'eye-health'],
      ['personal-growth', 'sun-protection', 'aging'],
      ['roadtrip', 'travel-journal', 'thailand-travel'],
      ['unmapped-topic'],
      [],
    ];
    fetch.mockResolvedValueOnce(jsonResponse({ items: categories.map((tags, index) => ({
      guid: `topic-${index}`, categories: tags, description: '<p>Existing opening paragraph.</p><p>More text.</p>',
    })) }));
    const { result } = renderHook(() => useAllBlogData());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.blogsData.map(item => item.tags)).toEqual([
      ['study-abroad', 'self-improvement', 'ielts', 'english-learning'],
      ['myopia', 'screentime', 'eye-health'],
      ['personal-growth', 'sun-protection', 'aging'],
      ['roadtrip', 'travel-journal', 'thailand-travel'],
      ['unmapped-topic'],
      [],
    ]);
    expect(result.current.blogsData[0].tag).toBe(categories[0].join(', '));
    expect(result.current.blogsData[0].preview).toBe('Existing opening paragraph.');
  });

  it('recovers from a failed request through retry', async () => {
    fetch.mockRejectedValueOnce(new Error('offline'));
    fetch.mockResolvedValueOnce(jsonResponse({ items: [{ guid: 'retried', description: 'Recovered' }] }));
    const { result } = renderHook(() => useAllBlogData());
    await waitFor(() => expect(result.current.hasError).toBe(true));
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
    expect(result.current.singleData.title).toBe('Selectable');
  });
});
