import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';
const getSnapshot = () => window.matchMedia?.(QUERY).matches ?? false;
// Avoid starting motion before the browser preference is available on hydration.
const getServerSnapshot = () => true;
const subscribe = (onChange) => {
  const media = window.matchMedia?.(QUERY);
  media?.addEventListener('change', onChange);
  return () => media?.removeEventListener('change', onChange);
};

export default function useReducedMotion() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
