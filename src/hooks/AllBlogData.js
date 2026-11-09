import { useState, useEffect, useCallback, useMemo } from "react";
import { parseISO, format } from "date-fns";

const CARD_TOPICS = [
  { tag: 'ielts', label: 'IELTS' },
  { tag: 'eye-health', label: 'Eye health' },
  { tag: 'sun-protection', label: 'Sun protection' },
  { tag: 'thailand-travel', label: 'Thailand travel' },
];

const useAllBlogData = () => {
  const [blogsData, setBlogsData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [singleData, setSingleData] = useState({});
  const [isOpen, setIsOpen] = useState(false);

  const [hasError, setHasError] = useState(false);
  const [requestVersion, setRequestVersion] = useState(0);
  const retryBlogs = useCallback(() => setRequestVersion((version) => version + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setHasError(false);

    const loadFeed = async () => {
      try {
        const response = await fetch('/api/writing', { signal: controller.signal });
        if (!response.ok) throw new Error(`Writing endpoint returned HTTP ${response.status}`);
        const data = await response.json();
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
          const topic = CARD_TOPICS.find(({ tag }) => item.categories?.includes(tag));
          const publishedAt = item.pubDate ? parseISO(item.pubDate) : null;
          return {
            id: item.guid,
            img: item.thumbnail ? item.thumbnail : item.description.match(/<img[^>]+src="([^">]+)"/)?.[1],
            title: item.title,
            author: item.author,
            date: publishedAt ? format(publishedAt, 'd MMMM yyyy, pp') : '',
            shortDate: publishedAt ? format(publishedAt, 'd MMM yyyy') : '',
            dateTime: publishedAt ? publishedAt.toISOString() : '',
            tag: (item.categories || []).join(', '),
            topic: topic?.label || '',
            link: item.guid,
            description: item.description,
            preview: Array.from(openingText || plainText).slice(0, 200).join(''),
          };
        });
        if (!controller.signal.aborted) setBlogsData(items);
      } catch (error) {
        if (controller.signal.aborted || error.name === 'AbortError') return;
        console.error('Blog fetch failed:', error);
        setHasError(true);
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    loadFeed();
    return () => controller.abort();
  }, [requestVersion]);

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
