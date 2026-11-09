import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';

const FIT = { scale: 1, x: 0, y: 0 };

export default function GalleryImage({ src, alt, expanded, active, buttonRef, onExpand }) {
  const [view, setView] = useState(FIT);
  const drag = useRef(null);
  const dragged = useRef(false);
  const zoomed = expanded && active && view.scale > 1;

  useEffect(() => {
    setView(FIT);
    drag.current = null;
  }, [expanded, active]);

  const stopDrag = (event) => {
    if (!drag.current || drag.current.id !== event.pointerId) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <button
      ref={buttonRef}
      type="button"
      className={`portfolio-image-preview${zoomed ? ' is-zoomed' : ''}`}
      aria-label="Enlarge image"
      aria-pressed={expanded ? zoomed : undefined}
      onClick={(event) => {
        if (dragged.current) { dragged.current = false; return; }
        if (expanded) setView(zoomed ? FIT : { scale: 2, x: 0, y: 0 });
        else onExpand(event);
      }}
      onPointerDown={(event) => {
        dragged.current = false;
        if (!zoomed || event.button !== 0) return;
        event.stopPropagation();
        const bounds = event.currentTarget.getBoundingClientRect();
        drag.current = { id: event.pointerId, startX: event.clientX, startY: event.clientY, ...view,
          maxX: bounds.width * (view.scale - 1) / 2, maxY: bounds.height * (view.scale - 1) / 2 };
        event.currentTarget.setPointerCapture(event.pointerId);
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
      onLostPointerCapture={() => { drag.current = null; }}
      onTouchStartCapture={(event) => { if (zoomed) event.stopPropagation(); }}
      onTouchMoveCapture={(event) => { if (zoomed) event.stopPropagation(); }}
      onDragStart={(event) => event.preventDefault()}
    >
      <Image src={src} alt={alt} sizes={expanded ? '100vw' : '(max-width: 1023px) 100vw, 560px'}
        style={{ transform: zoomed ? `translate(${view.x}px, ${view.y}px) scale(${view.scale})` : undefined }} />
      {!expanded && <i className="fa fa-expand portfolio-image-enlarge" aria-hidden="true"></i>}
    </button>
  );
}
