import { useEffect, useRef, useState } from 'react';

const useExpandableList = (items, initialCount) => {
  const [showAll, setShowAll] = useState(false);
  const pendingToggle = useRef(null);
  const visible = showAll ? items : items.slice(0, initialCount);
  const toggle = (event) => {
    pendingToggle.current = event?.currentTarget ? {
      trigger: event.currentTarget,
      keyboard: event.detail === 0,
      collapsing: showAll,
    } : null;
    setShowAll(prev => !prev);
  };

  useEffect(() => {
    const pending = pendingToggle.current;
    pendingToggle.current = null;
    if (!pending) return;
    const { trigger, keyboard, collapsing } = pending;
    if (!trigger.isConnected || (!keyboard && !collapsing)) return;
    if (keyboard && document.activeElement !== trigger) return;

    const rect = trigger.getBoundingClientRect();
    const padding = getComputedStyle(document.documentElement);
    const top = parseFloat(padding.scrollPaddingTop) || 0;
    const bottom = window.innerHeight - (parseFloat(padding.scrollPaddingBottom) || 0);
    const width = document.documentElement.clientWidth || window.innerWidth;
    if (rect.top < top || rect.bottom > bottom || rect.left < 0 || rect.right > width) {
      trigger.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [showAll]);
  return { visible, showAll, toggle };
};

export default useExpandableList;
