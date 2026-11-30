import Parser from 'rss-parser';
import { mediumFeedURL } from '../../config';
import {
  WRITING_CACHE_SECONDS as CACHE_SECONDS,
  WRITING_STALE_SECONDS as STALE_SECONDS,
} from '../../../utils/writing-cache';

const parser = new Parser();
const REFRESH_RETRY_MS = 30 * 1000;

let cachedFeed = null;
let pendingRefresh = null;
let retryRefreshAt = 0;

async function refreshFeed() {
  const response = await fetch(mediumFeedURL, {
    headers: { Accept: 'application/rss+xml, application/xml;q=0.9, text/xml;q=0.8' },
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`Medium returned HTTP ${response.status}`);
  }

  const feed = await parser.parseString(await response.text());
  const items = feed.items.map((item) => ({
    guid: item.guid || item.link,
    title: item.title || '',
    author: item.creator || item.author || '',
    pubDate: item.isoDate || '',
    categories: item.categories || [],
    description: item['content:encoded'] || item.content || '',
  }));

  cachedFeed = { items, expiresAt: Date.now() + CACHE_SECONDS * 1000 };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }

  let now = Date.now();
  if (now >= (cachedFeed?.expiresAt ?? 0) && now >= retryRefreshAt) {
    if (!pendingRefresh) {
      pendingRefresh = refreshFeed()
        .catch(error => {
          retryRefreshAt = Date.now() + REFRESH_RETRY_MS;
          console.error('Medium RSS fetch failed:', error.message);
        })
        .finally(() => {
          pendingRefresh = null;
        });
    }
    await pendingRefresh;
    now = Date.now();
  }

  const expiresAt = cachedFeed?.expiresAt ?? 0;
  if (now >= expiresAt) {
    if (cachedFeed && now < expiresAt + STALE_SECONDS * 1000) {
      return res.status(200).json(cachedFeed);
    }
    return res.status(502).json({ error: 'MEDIUM_FEED_UNAVAILABLE' });
  }

  // Reusing memory-cached data must not restart its freshness at the CDN.
  const remainingSeconds = Math.floor((expiresAt - now) / 1000);
  res.setHeader(
    'Cache-Control',
    `public, max-age=0, s-maxage=${remainingSeconds}, stale-while-revalidate=300, stale-if-error=${STALE_SECONDS}`,
  );
  return res.status(200).json(cachedFeed);
}
