import { useEffect, useRef, useState } from 'react';

const useExpandableList = (items, initialCount) => {
  const [showAll, setShowAll] = useState(false);
  const keyboardTrigger = useRef(null);
  const visible = showAll ? items : items.slice(0, initialCount);
  const toggle = (event) => {
    keyboardTrigger.current = event?.detail === 0 ? event.currentTarget : null;
    setShowAll(prev => !prev);
  };

  useEffect(() => {
    const trigger = keyboardTrigger.current;
    keyboardTrigger.current = null;
    if (trigger && document.activeElement === trigger) {
      trigger.scrollIntoView({ block: 'center', inline: 'nearest' });
    }
  }, [showAll]);
  return { visible, showAll, toggle };
};

export default useExpandableList;
