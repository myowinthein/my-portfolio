import { useEffect, useRef, useState } from 'react';
import AnimatedCursor from 'react-animated-cursor';

const nativeTargets = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), .blog-excerpt, .portfolio-image-preview, video, audio, [draggable="true"]';
const interactiveTargets = 'a, button, label[for], [role="button"], [role="tab"], .link';
// Pointer visibility is delegated so it also covers newly opened dialogs.
const clickables = [':not(*)'];
const innerStyle = { display: 'none' };
const outerStyle = {
  zIndex: 3000,
  backgroundColor: 'var(--cursor-ring-fill)',
  border: '1px solid var(--main-primary-color)',
  boxSizing: 'border-box',
  boxShadow: '0 0 0 1px rgba(255,255,255,0.55), 0 0 2px 2px rgba(0,0,0,0.3)',
  transform: 'translate(-50%, -50%)',
  transition: 'opacity 0.15s ease, width 0.12s ease, height 0.12s ease',
};

export default function SiteCursor() {
  const [enabled, setEnabled] = useState(false);
  const visualRef = useRef(null);

  useEffect(() => {
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const root = document.documentElement;
    // The previous cursor engine left this inline style behind during hot reload.
    if (document.body.style.cursor === 'none') document.body.style.removeProperty('cursor');
    let eligible = false;
    let nativeDrag = false;

    const hide = () => {
      nativeDrag = false;
      root.classList.remove('has-cursor-halo', 'has-native-text-drag');
    };
    const updateEligibility = () => {
      eligible = finePointer.matches && !reducedMotion.matches && !navigator.maxTouchPoints;
      setEnabled(eligible);
      hide();
    };
    const updatePointer = (event) => {
      const target = event.target;
      const showHalo = eligible && Boolean(visualRef.current) && target instanceof Element &&
        (!event.pointerType || event.pointerType === 'mouse') && !nativeDrag &&
        !target.closest(`${nativeTargets}, ${interactiveTargets}`);
      // A forced toggle leaves the class attribute untouched when the state is
      // unchanged. add/remove rewrite it on every movement, invalidating styles.
      root.classList.toggle('has-cursor-halo', showHalo);
    };
    const startDrag = (event) => {
      nativeDrag = event.target instanceof Element && Boolean(event.target.closest(nativeTargets));
      const textDrag = nativeDrag && event.target.closest('input, textarea, [contenteditable]:not([contenteditable="false"]), .blog-excerpt');
      root.classList.toggle('has-native-text-drag', Boolean(textDrag));
    };
    const endDrag = (event) => {
      nativeDrag = false;
      root.classList.remove('has-native-text-drag');
      updatePointer(event);
    };
    const leave = (event) => {
      if (!event.relatedTarget) hide();
    };

    updateEligibility();
    finePointer.addEventListener('change', updateEligibility);
    reducedMotion.addEventListener('change', updateEligibility);
    document.addEventListener('pointermove', updatePointer, true);
    document.addEventListener('pointerover', updatePointer, true);
    document.addEventListener('pointerdown', startDrag, true);
    document.addEventListener('pointerup', endDrag, true);
    document.addEventListener('pointercancel', endDrag, true);
    window.addEventListener('pointerout', leave);
    window.addEventListener('blur', hide);

    return () => {
      hide();
      finePointer.removeEventListener('change', updateEligibility);
      reducedMotion.removeEventListener('change', updateEligibility);
      document.removeEventListener('pointermove', updatePointer, true);
      document.removeEventListener('pointerover', updatePointer, true);
      document.removeEventListener('pointerdown', startDrag, true);
      document.removeEventListener('pointerup', endDrag, true);
      document.removeEventListener('pointercancel', endDrag, true);
      window.removeEventListener('pointerout', leave);
      window.removeEventListener('blur', hide);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div className="site-cursor" ref={visualRef} aria-hidden="true">
      <AnimatedCursor
        innerSize={0}
        outerSize={24}
        trailingSpeed={2.5}
        outerScale={0.9}
        clickables={clickables}
        showSystemCursor
        innerStyle={innerStyle}
        outerStyle={outerStyle}
      />
    </div>
  );
}
