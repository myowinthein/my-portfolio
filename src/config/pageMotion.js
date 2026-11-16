// Keep the original pair available for comparison while the temporary panel
// uses the recommended pair as its default.
export const originalPageMotion = Object.freeze({
  content: 'fade-up', contentDuration: 1200, contentEasing: 'ease',
  cover: 'wipe-down', coverDuration: 900, coverEasing: 'tunis',
});
export const pageMotionDefaults = Object.freeze({
  ...originalPageMotion,
  content: 'fade-up-soft', contentDuration: 650, contentEasing: 'ease-out', cover: 'none',
});

export const contentEntrances = [
  { value: 'none', label: 'None', transform: 'none', toTransform: 'none', opacity: 1 },
  { value: 'fade', label: 'Fade', transform: 'none', opacity: 0 },
  ...[
    ['fade-up-soft', 'Gentle rise (40px)', 'translate3d(0, 40px, 0)'],
    ['fade-up', 'Fade up', 'translate3d(0, 100px, 0)'],
    ['fade-down', 'Fade down', 'translate3d(0, -100px, 0)'],
    ['fade-left', 'Fade from right', 'translate3d(100px, 0, 0)'],
    ['fade-right', 'Fade from left', 'translate3d(-100px, 0, 0)'],
    ['zoom-in', 'Zoom in', 'scale(.6)'],
    ['zoom-out', 'Zoom out', 'scale(1.2)'],
  ].map(([value, label, transform]) => ({ value, label, transform, opacity: 0 })),
  ...[
    ['slide-up', 'Slide up', 'translate3d(0, 100%, 0)'],
    ['slide-down', 'Slide down', 'translate3d(0, -100%, 0)'],
    ['slide-left', 'Slide from right', 'translate3d(100%, 0, 0)'],
    ['slide-right', 'Slide from left', 'translate3d(-100%, 0, 0)'],
    ['flip-left', 'Flip from left', 'perspective(2500px) rotateY(-100deg)'],
    ['flip-right', 'Flip from right', 'perspective(2500px) rotateY(100deg)'],
    ['flip-up', 'Flip up', 'perspective(2500px) rotateX(-100deg)'],
    ['flip-down', 'Flip down', 'perspective(2500px) rotateX(100deg)'],
  ].map(([value, label, transform]) => ({ value, label, transform, opacity: 1,
    toTransform: value.startsWith('flip') ? transform.replace(/-?100deg/, '0deg') : 'translate3d(0, 0, 0)' })),
];

export const coverEntrances = [
  { value: 'none', label: 'None', clip: 'inset(0)', opacity: 0 },
  { value: 'wipe-down', label: 'Top to bottom (original)', clip: 'inset(100% 0 0)', opacity: 1 },
  { value: 'wipe-up', label: 'Bottom to top', clip: 'inset(0 0 100%)', opacity: 1 },
  { value: 'wipe-right', label: 'Left to right', clip: 'inset(0 0 0 100%)', opacity: 1 },
  { value: 'wipe-left', label: 'Right to left', clip: 'inset(0 100% 0 0)', opacity: 1 },
  { value: 'fade', label: 'Fade away', clip: 'inset(0)', opacity: 0 },
];

export const entranceEasings = [
  { value: 'ease', label: 'Ease', css: 'ease' },
  { value: 'ease-out', label: 'Ease out', css: 'ease-out' },
  { value: 'ease-in-out', label: 'Ease in and out', css: 'ease-in-out' },
  { value: 'linear', label: 'Linear', css: 'linear' },
  { value: 'tunis', label: 'Original cover curve', css: 'cubic-bezier(0.77, 0, 0.175, 1)' },
];

export const homeEntryPreviewDefinition = {
  defaults: pageMotionDefaults, original: originalPageMotion, contentEntrances, coverEntrances, entranceEasings,
  storageKey: 'myowin-home-entry-preview', queryPrefix: 'motion-',
};
