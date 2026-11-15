import Parser from 'rss-parser';
import { mediumFeedURL } from '../../config';
import {
  WRITING_CACHE_SECONDS as CACHE_SECONDS,
  WRITING_STALE_SECONDS as STALE_SECONDS,
} from '../../../utils/writing-cache';

const parser = new Parser();

let cachedFeed = null;
let cacheExpiresAt = 0;
let pendingRefresh = null;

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

  cacheExpiresAt = Date.now() + CACHE_SECONDS * 1000;
  cachedFeed = { items, expiresAt: cacheExpiresAt };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }

  try {
    if (!cachedFeed || Date.now() >= cacheExpiresAt) {
      if (!pendingRefresh) {
        pendingRefresh = refreshFeed().finally(() => {
          pendingRefresh = null;
        });
      }
      await pendingRefresh;
    }

    // Reusing memory-cached data must not restart its freshness at the CDN.
    const remainingSeconds = Math.max(0, Math.floor((cacheExpiresAt - Date.now()) / 1000));
    res.setHeader(
      'Cache-Control',
      `public, max-age=0, s-maxage=${remainingSeconds}, stale-while-revalidate=300, stale-if-error=${STALE_SECONDS}`,
    );
    return res.status(200).json(cachedFeed);
  } catch (error) {
    console.error('Medium RSS fetch failed:', error.message);

    if (cachedFeed && Date.now() < cacheExpiresAt + STALE_SECONDS * 1000) {
      return res.status(200).json(cachedFeed);
    }

    return res.status(502).json({ error: 'MEDIUM_FEED_UNAVAILABLE' });
  }
}
