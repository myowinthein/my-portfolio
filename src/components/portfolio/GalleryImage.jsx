import Image from 'next/image';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { GALLERY_IMAGE_SIZES } from './projectMedia';

const FIT = { scale: 1, x: 0, y: 0 };
const PAN_STEP = 80;
const PAN_DIRECTIONS = [
  { label: 'Pan left', key: 'ArrowLeft', x: 1, y: 0, path: 'm14 6-6 6 6 6' },
  { label: 'Pan up', key: 'ArrowUp', x: 0, y: 1, path: 'm6 14 6-6 6 6' },
  { label: 'Pan down', key: 'ArrowDown', x: 0, y: -1, path: 'm6 10 6 6 6-6' },
  { label: 'Pan right', key: 'ArrowRight', x: -1, y: 0, path: 'm10 6 6 6-6 6' },
];
const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));
const limits = (view, bounds) => ({ x: bounds.width * (view.scale - 1) / 2, y: bounds.height * (view.scale - 1) / 2 });

export default function GalleryImage({ src, alt, expanded, active, onExpand, priority = false }) {
  const [view, setView] = useState(FIT);
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const [panning, setPanning] = useState(false);
  const imageId = useId();
  const imageRef = useRef(null);
  const drag = useRef(null);
  const dragged = useRef(false);
  const zoomed = expanded && active && view.scale > 1;
  const max = limits(view, bounds);

  const measure = useCallback(() => {
    const element = imageRef.current;
    if (!element) return;
    const { width, height } = element.getBoundingClientRect();
    const next = { width, height };
    setBounds(current => current.width === width && current.height === height ? current : next);
    setView(current => {
      const max = limits(current, next);
      const x = clamp(current.x, max.x), y = clamp(current.y, max.y);
      return x === current.x && y === current.y ? current : { ...current, x, y };
    });
  }, []);

  const cancelDrag = useCallback(() => {
    const previous = drag.current;
    drag.current = null;
    dragged.current = false;
    setPanning(false);
    if (previous && imageRef.current?.hasPointerCapture?.(previous.id)) {
      imageRef.current.releasePointerCapture(previous.id);
    }
  }, []);

  useEffect(() => {
    setView(FIT);
    cancelDrag();
    measure();
  }, [expanded, active, cancelDrag, measure]);

  useEffect(() => {
    const element = imageRef.current;
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(element);
    window.addEventListener('resize', measure);
    window.addEventListener('blur', cancelDrag);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('blur', cancelDrag);
      const previous = drag.current;
      drag.current = null;
      if (previous && element.hasPointerCapture?.(previous.id)) element.releasePointerCapture(previous.id);
    };
  }, [cancelDrag, measure]);

  const pan = (x, y) => {
    if (!zoomed) return;
    const bounds = imageRef.current.getBoundingClientRect();
    setBounds({ width: bounds.width, height: bounds.height });
    setView(current => {
      const max = limits(current, bounds);
      return { ...current, x: clamp(current.x + x * PAN_STEP, max.x), y: clamp(current.y + y * PAN_STEP, max.y) };
    });
  };

  const panWithKeyboard = (event) => {
    const direction = zoomed && PAN_DIRECTIONS.find(direction => direction.key === event.key);
    if (!direction || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    event.stopPropagation();
    pan(direction.x, direction.y);
  };

  const stopDrag = (event) => {
    if (!drag.current || drag.current.id !== event.pointerId) return;
    drag.current = null;
    setPanning(false);
    if (event.type === 'pointercancel') dragged.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <>
      <button
        ref={imageRef}
        type="button"
        className={`portfolio-image-preview${zoomed ? ' is-zoomed' : ''}${panning ? ' is-panning' : ''}`}
        aria-label="Enlarge image"
        aria-describedby={alt ? imageId : undefined}
        aria-pressed={expanded ? zoomed : undefined}
        aria-keyshortcuts={zoomed ? 'ArrowLeft ArrowRight ArrowUp ArrowDown' : undefined}
        onClick={(event) => {
          if (dragged.current && event.detail !== 0) { dragged.current = false; return; }
          dragged.current = false;
          measure();
          if (expanded) setView(zoomed ? FIT : { scale: 2, x: 0, y: 0 });
          else onExpand(event);
        }}
        onKeyDown={panWithKeyboard}
        onPointerDown={(event) => {
          dragged.current = false;
          if (!zoomed || event.button !== 0) return;
          event.stopPropagation();
          const bounds = event.currentTarget.getBoundingClientRect();
          drag.current = { id: event.pointerId, startX: event.clientX, startY: event.clientY, ...view,
            maxX: bounds.width * (view.scale - 1) / 2, maxY: bounds.height * (view.scale - 1) / 2 };
          event.currentTarget.setPointerCapture(event.pointerId);
          setPanning(true);
        }}
        onPointerMove={(event) => {
          const origin = drag.current;
          if (!origin || origin.id !== event.pointerId) return;
          const dx = event.clientX - origin.startX;
          const dy = event.clientY - origin.startY;
          if (Math.abs(dx) + Math.abs(dy) > 4) dragged.current = true;
          setView({ scale: origin.scale,
            x: Math.max(-origin.maxX, Math.min(origin.maxX, origin.x + dx)),
            y: Math.max(-origin.maxY, Math.min(origin.maxY, origin.y + dy)) });
        }}
        onPointerUp={stopDrag}
        onPointerCancel={stopDrag}
        onLostPointerCapture={() => { if (drag.current) cancelDrag(); }}
        onTouchStartCapture={(event) => { if (zoomed) event.stopPropagation(); }}
        onTouchMoveCapture={(event) => { if (zoomed) event.stopPropagation(); }}
        onDragStart={(event) => event.preventDefault()}
      >
        <Image id={imageId} src={src} alt={alt} unoptimized={expanded} priority={priority}
          sizes={expanded ? '100vw' : GALLERY_IMAGE_SIZES}
          style={{ transform: zoomed ? `translate(${view.x}px, ${view.y}px) scale(${view.scale})` : undefined }} />
      </button>
      {zoomed && (
        <div className="portfolio-image-pan-controls" role="group" aria-label="Image panning" onKeyDown={panWithKeyboard}
          onPointerDown={(event) => event.stopPropagation()}
          onTouchStart={(event) => event.stopPropagation()}
          onTouchMove={(event) => event.stopPropagation()}>
          {PAN_DIRECTIONS.map(direction => {
            const unavailable = direction.x ? (direction.x > 0 ? view.x >= max.x : view.x <= -max.x)
              : (direction.y > 0 ? view.y >= max.y : view.y <= -max.y);
            return (
              <button key={direction.key} type="button" aria-label={direction.label} aria-disabled={unavailable}
                onClick={() => { if (!unavailable) pan(direction.x, direction.y); }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d={direction.path} /></svg>
              </button>
            );
          })}
          <button type="button" aria-label="Zoom out" onClick={() => {
            cancelDrag();
            setView(FIT);
            imageRef.current.focus({ preventScroll: true });
          }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10" cy="10" r="6" /><path d="M7 10h6m2 5 6 6" /></svg>
          </button>
        </div>
      )}
    </>
  );
}
