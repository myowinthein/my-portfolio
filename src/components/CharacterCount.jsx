import { useEffect, useState } from 'react';

export default function CharacterCount({ id, value, limit, composing }) {
  // Contact validation counts the trimmed value using JavaScript string length.
  const length = value.trim().length;
  const showCount = length >= limit * 0.8;
  const over = length > limit;
  const message = over
    ? `${length - limit} ${length - limit === 1 ? 'character' : 'characters'} over the ${limit}-character limit`
    : showCount ? `${length} / ${limit} characters` : '';
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => {
    if (composing) return;
    const timer = setTimeout(() => setAnnouncement(showCount && length ? message : ''), 650);
    return () => clearTimeout(timer);
  }, [composing, length, message, showCount]);
  return <>
    <p id={id} hidden={!showCount} className={`contact-limit${over && !composing ? ' contact-limit--over' : ''}`}>{message}</p>
    <span className="visually-hidden" aria-live="polite" aria-atomic="true">{announcement}</span>
  </>;
}
