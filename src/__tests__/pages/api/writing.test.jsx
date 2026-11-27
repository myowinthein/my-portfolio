import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

vi.mock('../../../config', () => ({
  mediumFeedURL: 'https://medium.com/feed/@myowinthein/',
}));

const article = `
  <item>
    <title><![CDATA[မြန်မာစာ & RSS]]></title>
    <link>https://example.com/story</link>
    <guid isPermaLink="false">https://medium.com/p/story</guid>
    <dc:creator><![CDATA[Martin]]></dc:creator>
    <pubDate>Thu, 05 Mar 2026 12:00:00 GMT</pubDate>
    <category>Backend</category>
    <category>AWS</category>
    <content:encoded><![CDATA[<p>Hello &amp; welcome</p><img src="https://example.com/cover.png">]]></content:encoded>
  </item>`;

const rss = (items = article) => `<?xml version="1.0"?>
  <rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"
       xmlns:content="http://purl.org/rss/1.0/modules/content/">
    <channel><title>Writing</title><link>https://example.com</link>${items}</channel>
  </rss>`;

function response() {
  return {
    setHeader: vi.fn(),
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
}

let handler;
let now;

beforeEach(async () => {
  vi.resetModules();
  now = Date.parse('2026-03-06T00:00:00Z');
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    text: async () => rss(),
  }));
  handler = (await import('../../../pages/api/writing')).default;
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('/api/writing', () => {
  it('fetches the configured RSS and preserves Unicode, article HTML, categories and dates', async () => {
    const res = response();
    await handler({ method: 'GET', query: { url: 'https://example.com/untrusted-feed' } }, res);

    expect(fetch).toHaveBeenCalledWith('https://medium.com/feed/@myowinthein/', {
      headers: { Accept: 'application/rss+xml, application/xml;q=0.9, text/xml;q=0.8' },
      signal: expect.any(AbortSignal),
    });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ items: [{
      guid: 'https://medium.com/p/story',
      title: 'မြန်မာစာ & RSS',
      author: 'Martin',
      pubDate: '2026-03-05T12:00:00.000Z',
      categories: ['Backend', 'AWS'],
      description: '<p>Hello &amp; welcome</p><img src="https://example.com/cover.png">',
    }], expiresAt: now + SIX_HOURS_MS });
    expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', expect.stringContaining('s-maxage=21600,'));
    expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', expect.stringContaining('stale-if-error=86400'));
  });

  it('returns every article supplied by the feed', async () => {
    fetch.mockResolvedValueOnce({ ok: true, text: async () => rss(article.repeat(12)) });
    const res = response();
    await handler({ method: 'GET' }, res);

    expect(res.json.mock.calls[0][0].items).toHaveLength(12);
  });

  it('supports a feed with a description, no categories, and no guid', async () => {
    fetch.mockResolvedValueOnce({ ok: true, text: async () => rss(`
      <item><title>Short post</title><link>https://example.com/short</link>
      <description><![CDATA[<p>Summary</p>]]></description></item>`),
    });
    const res = response();
    await handler({ method: 'GET' }, res);

    expect(res.json.mock.calls[0][0].items[0]).toEqual({
      guid: 'https://example.com/short', title: 'Short post', author: '',
      pubDate: '', categories: [], description: '<p>Summary</p>',
    });
  });

  it('reuses the feed for six hours, then refreshes it', async () => {
    await handler({ method: 'GET' }, response());
    now += SIX_HOURS_MS - 1;
    await handler({ method: 'GET' }, response());
    expect(fetch).toHaveBeenCalledTimes(1);

    now += 1;
    await handler({ method: 'GET' }, response());
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('gives the CDN only the remaining freshness of a cached feed', async () => {
    const first = response();
    await handler({ method: 'GET' }, first);
    const expiresAt = now + SIX_HOURS_MS;
    expect(first.json.mock.calls[0][0].expiresAt).toBe(expiresAt);

    now = expiresAt - 1000;
    const nearlyExpired = response();
    await handler({ method: 'GET' }, nearlyExpired);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(nearlyExpired.setHeader).toHaveBeenLastCalledWith(
      'Cache-Control', expect.stringContaining('s-maxage=1,'),
    );
    expect(nearlyExpired.json.mock.calls[0][0].expiresAt).toBe(expiresAt);

    now += 999;
    const fractionalSecond = response();
    await handler({ method: 'GET' }, fractionalSecond);
    expect(fractionalSecond.setHeader).toHaveBeenLastCalledWith(
      'Cache-Control', expect.stringContaining('s-maxage=0,'),
    );

    now += 1;
    const refreshed = response();
    await handler({ method: 'GET' }, refreshed);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(refreshed.json.mock.calls[0][0].expiresAt).toBe(now + SIX_HOURS_MS);
  });

  it('shares a single refresh between concurrent requests', async () => {
    let resolveFetch;
    fetch.mockReturnValueOnce(new Promise(resolve => { resolveFetch = resolve; }));
    const first = response();
    const second = response();
    const requests = [handler({ method: 'GET' }, first), handler({ method: 'GET' }, second)];
    resolveFetch({ ok: true, text: async () => rss() });
    await Promise.all(requests);

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(first.json.mock.calls[0][0]).toEqual(second.json.mock.calls[0][0]);
  });

  it('serves stale articles without contacting Medium again until the cooldown ends', async () => {
    const first = response();
    await handler({ method: 'GET' }, first);
    now += SIX_HOURS_MS;
    fetch.mockRejectedValueOnce(new Error('upstream unavailable'));
    const stale = response();
    await handler({ method: 'GET' }, stale);

    expect(stale.status).toHaveBeenCalledWith(200);
    expect(stale.json.mock.calls[0][0]).toEqual(first.json.mock.calls[0][0]);
    expect(stale.setHeader).toHaveBeenLastCalledWith('Cache-Control', 'no-store');

    now += 29_999;
    const duringCooldown = response();
    await handler({ method: 'GET' }, duringCooldown);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(duringCooldown.status).toHaveBeenCalledWith(200);
    expect(duringCooldown.json).toHaveBeenCalledWith(first.json.mock.calls[0][0]);
    expect(duringCooldown.setHeader).toHaveBeenLastCalledWith('Cache-Control', 'no-store');

    now += 1;
    const recovered = response();
    await handler({ method: 'GET' }, recovered);
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(recovered.setHeader).toHaveBeenLastCalledWith('Cache-Control', expect.stringContaining('s-maxage=21600,'));
    expect(recovered.json.mock.calls[0][0].expiresAt).toBe(now + SIX_HOURS_MS);
  });

  it.each([
    ['HTTP errors', () => Promise.resolve({ ok: false, status: 503 })],
    ['invalid XML', () => Promise.resolve({ ok: true, text: async () => '<html>Unavailable</html>' })],
    ['timeouts', () => Promise.reject(new DOMException('Timed out', 'TimeoutError'))],
  ])('returns an uncached 502 on %s without a previous feed', async (_, fetchResult) => {
    fetch.mockImplementationOnce(fetchResult);
    const res = response();
    await handler({ method: 'GET' }, res);

    expect(res.status).toHaveBeenCalledWith(502);
    expect(res.json).toHaveBeenCalledWith({ error: 'MEDIUM_FEED_UNAVAILABLE' });
    expect(res.setHeader).toHaveBeenLastCalledWith('Cache-Control', 'no-store');

    const duringCooldown = response();
    await handler({ method: 'GET' }, duringCooldown);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(duringCooldown.status).toHaveBeenCalledWith(502);
  });

  it('expires the stale fallback after one day even during a cooldown', async () => {
    await handler({ method: 'GET' }, response());
    now += SIX_HOURS_MS + 24 * 60 * 60 * 1000 - 1;
    fetch.mockRejectedValueOnce(new Error('upstream unavailable'));
    const lastStale = response();
    await handler({ method: 'GET' }, lastStale);
    expect(lastStale.status).toHaveBeenCalledWith(200);

    now += 1;
    const res = response();
    await handler({ method: 'GET' }, res);

    expect(res.status).toHaveBeenCalledWith(502);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('rejects other methods before fetching Medium', async () => {
    const res = response();
    await handler({ method: 'POST' }, res);

    expect(fetch).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(405);
    expect(res.setHeader).toHaveBeenCalledWith('Allow', 'GET');
  });
});
