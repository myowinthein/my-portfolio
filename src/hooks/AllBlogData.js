import { useState, useEffect, useCallback, useMemo } from "react";
import { parseISO, format } from "date-fns";
import { toast } from "react-toastify";
import { toastOptions } from "../config";

const useAllBlogData = () => {
  const [blogsData, setBlogsData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [singleData, setSingleData] = useState({});
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/writing', { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Writing endpoint returned HTTP ${res.status}`);
        return res.json();
      })
      .then(
        (data) => {
          if (!data?.items) {
            toast.error("Failed to fetch blogs!", toastOptions);
            setIsLoading(false);
            return;
          }
          const items = data.items.map((item) => {
            const plainText = item.description.replace(/<[^>]*>/g, '');
            return {
              id: item.guid,
              img: item.thumbnail ? item.thumbnail : item.description.match(/<img[^>]+src="([^">]+)"/)?.[1],
              title: item.title,
              author: item.author,
              date: item.pubDate ? format(parseISO(item.pubDate), 'd MMMM yyyy, pp') : '',
              tag: (item.categories || []).join(', '),
              link: item.guid,
              description: item.description,
              preview: plainText.slice(0, 200),
            };
          });
          setBlogsData(items);
          setIsLoading(false);
        },
        (err) => {
          if (err.name === 'AbortError') return;
          console.error('Blog fetch failed:', err);
          toast.error("Failed to fetch blogs!", toastOptions);
          setIsLoading(false);
        }
      )
      .catch((err) => {
        if (err.name === 'AbortError') return;
        console.error('Blog fetch failed:', err);
        toast.error("Failed to fetch blogs!", toastOptions);
        setIsLoading(false);
      });
    return () => controller.abort();
  }, []);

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
    handleBlogsData,
  }), [singleData, isOpen, blogsData, isLoading, handleBlogsData]);
};

export default useAllBlogData;
