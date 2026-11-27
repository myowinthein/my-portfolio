import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { parseISO, format } from "date-fns";
import { WRITING_CACHE_SECONDS } from '../../utils/writing-cache';

const REFRESH_CHECK_MS = 60 * 1000;
const REQUEST_TIMEOUT_MS = 15 * 1000;

const useAllBlogData = ({ enabled = true } = {}) => {
  const [blogsData, setBlogsData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [singleData, setSingleData] = useState({});
  const [isOpen, setIsOpen] = useState(false);

  const [hasError, setHasError] = useState(false);
  const [requestVersion, setRequestVersion] = useState(0);
  const hasLoadedRef = useRef(false);
  const inFlightRef = useRef(false);
  const nextRefreshAtRef = useRef(0);
  const loadedVersionRef = useRef(0);
  const retryBlogs = useCallback(() => {
    if (!hasLoadedRef.current) setIsLoading(true);
    setRequestVersion((version) => version + 1);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    if (hasLoadedRef.current && requestVersion === loadedVersionRef.current && Date.now() < nextRefreshAtRef.current) return;
    loadedVersionRef.current = requestVersion;
    const controller = new AbortController();
    inFlightRef.current = true;
    if (!hasLoadedRef.current) setIsLoading(true);
    setHasError(false);

    const finishRequest = (error) => {
      if (controller.signal.aborted) return;
      window.clearTimeout(timeout);
      inFlightRef.current = false;
      setIsLoading(false);
      if (error && error.name !== 'AbortError') {
        console.error('Blog fetch failed:', error);
        nextRefreshAtRef.current = Date.now() + REFRESH_CHECK_MS;
        if (!hasLoadedRef.current) setHasError(true);
      }
    };
    const timeout = window.setTimeout(() => {
      finishRequest(new Error('Writing endpoint timed out'));
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    const loadFeed = async () => {
      try {
        const response = await fetch('/api/writing', { signal: controller.signal });
        if (!response.ok) throw new Error(`Writing endpoint returned HTTP ${response.status}`);
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (!Array.isArray(data?.items)) throw new Error('Writing endpoint returned an invalid feed');

        const items = data.items.map((item) => {
          // A template decodes entities without loading the feed's images or
          // executing its markup. Separate block boundaries before extracting text.
          const template = document.createElement('template');
          template.innerHTML = item.description.replace(
            /<\/(?:p|div|h[1-6]|li|blockquote|figure|pre|tr)>|<br\s*\/?>/gi,
            '$& ',
          );
          const plainText = template.content.textContent.replace(/\s+/g, ' ').trim();
          const openingBlock = template.content.querySelector('h1, h2, h3, h4, h5, h6, p');
          const openingText = openingBlock?.textContent.replace(/\s+/g, ' ').trim();
          const publishedAt = item.pubDate ? parseISO(item.pubDate) : null;
          return {
            id: item.guid,
            img: item.thumbnail ? item.thumbnail : item.description.match(/<img[^>]+src="([^">]+)"/)?.[1],
            title: item.title,
            author: item.author,
            date: publishedAt ? format(publishedAt, 'd MMM yyyy, h:mm a') : '',
            dateTime: publishedAt ? publishedAt.toISOString() : '',
            tags: item.categories || [],
            link: item.guid,
            description: item.description,
            preview: Array.from(openingText || plainText).slice(0, 200).join(''),
          };
        });
        setBlogsData(items);
        hasLoadedRef.current = true;
        const now = Date.now();
        const maximumExpiry = now + WRITING_CACHE_SECONDS * 1000;
        const expiresAt = Number.isFinite(data.expiresAt) ? data.expiresAt : maximumExpiry;
        // Honor CDN response age, but back off briefly for stale fallback data.
        nextRefreshAtRef.current = Math.max(now + REFRESH_CHECK_MS, Math.min(expiresAt, maximumExpiry));
        finishRequest();
      } catch (error) {
        finishRequest(error);
      }
    };

    loadFeed();
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
      inFlightRef.current = false;
    };
  }, [requestVersion, enabled]);

  useEffect(() => {
    if (!enabled) return;
    const refreshIfStale = () => {
      if (document.visibilityState === 'hidden' || inFlightRef.current || Date.now() < nextRefreshAtRef.current) return;
      // Reserve the refresh before React renders so simultaneous return events share it.
      inFlightRef.current = true;
      retryBlogs();
    };
    const interval = window.setInterval(refreshIfStale, REFRESH_CHECK_MS);
    window.addEventListener('focus', refreshIfStale);
    window.addEventListener('online', refreshIfStale);
    document.addEventListener('visibilitychange', refreshIfStale);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshIfStale);
      window.removeEventListener('online', refreshIfStale);
      document.removeEventListener('visibilitychange', refreshIfStale);
    };
  }, [retryBlogs, enabled]);

  const handleBlogsData = useCallback((id) => {
    const find = blogsData.find((item) => item.id === id);
    setSingleData(find);
    setIsOpen(true);
  }, [blogsData]);

  return useMemo(() => ({
    singleData,
    isOpen,
    setIsOpen,
    blogsData,
    isLoading,
    hasError,
    retryBlogs,
    handleBlogsData,
  }), [singleData, isOpen, blogsData, isLoading, hasError, retryBlogs, handleBlogsData]);
};

export default useAllBlogData;
