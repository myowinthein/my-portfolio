import Parser from 'rss-parser';
import { mediumFeedURL } from '../../config';

const CACHE_SECONDS = 30 * 60;
const STALE_SECONDS = 24 * 60 * 60;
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
  const items = feed.items.slice(0, 9).map((item) => ({
    guid: item.guid || item.link,
    title: item.title || '',
    author: item.creator || item.author || '',
    pubDate: item.isoDate ? item.isoDate.slice(0, 19).replace('T', ' ') : '',
    categories: item.categories || [],
    description: item['content:encoded'] || item.content || '',
  }));

  cachedFeed = { items };
  cacheExpiresAt = Date.now() + CACHE_SECONDS * 1000;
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

    res.setHeader(
      'Cache-Control',
      `public, max-age=0, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=300, stale-if-error=${STALE_SECONDS}`,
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
