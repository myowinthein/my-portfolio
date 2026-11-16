import { describe, expect, it, vi } from 'vitest';
import { carryGrip, drawFrame, frameMetrics, NYO_SHEETS } from './nyo-art';

describe('Nyo frame painting', () => {
  it('updates motion without rewriting unchanged frame styles', () => {
    const element = document.createElement('div'), cell = { sheet: 'special', row: 0, frame: 0 };
    const observer = new MutationObserver(() => {}); observer.observe(element, { attributes: true });
    drawFrame(element, cell, 200, 400); observer.takeRecords();
    drawFrame(element, cell, 200, 400);
    expect(observer.takeRecords()).toHaveLength(0);
    drawFrame(element, cell, 205, 400);
    expect(observer.takeRecords()).toHaveLength(1); // only transform changes
    drawFrame(element, { ...cell, frame: 1 }, 205, 400);
    expect(element.style.backgroundPosition).not.toBe('');
    observer.disconnect();
  });

  it('restores opacity after a scene fade even when the frame is unchanged', () => {
    const element = document.createElement('div'), cell = { sheet: 'core', row: 0, frame: 0 };
    drawFrame(element, cell, 200, 400); element.style.opacity = '0';
    drawFrame(element, cell, 200, 400); expect(element.style.opacity).toBe('1');
  });

  it('keeps the carried grip at the pointer and avoids repainting its origin', () => {
    const element = document.createElement('div'), cell = { sheet: 'special', row: 2, frame: 0 };
    const m = frameMetrics(cell), grip = carryGrip(cell);
    const feet = 250 + (m.sole - grip.y) * m.scale;
    drawFrame(element, cell, 300, feet, { anchor: grip, rotation: 8 });
    expect(element.style.transformOrigin).toBe(`${grip.x}px ${grip.y}px`);
    expect(element.style.transform).toContain(`translate3d(${(300 - grip.x).toFixed(2)}px, ${(250 - grip.y).toFixed(2)}px, 0) rotate(8deg)`);
    const set = vi.spyOn(element.style, 'setProperty');
    drawFrame(element, cell, 310, feet, { anchor: grip, rotation: 4 });
    expect(set).not.toHaveBeenCalled(); set.mockRestore();
  });
});

const luminance = rgb => rgb.reduce((total, channel, i) => total + channel * [.2126, .7152, .0722][i], 0);
const original = { navy: [20, 34, 71], cream: [209, 194, 172] };

describe('Nyo palette continuity', () => {
  // Representative opaque median-tone pixels sampled from the actual atlas
  // rows. Comparing materials avoids confusing more exposed cream/tail area
  // with a lighting change when the posture changes.
  it.each([
    { sheet: 'actions', row: 0, navy: [33, 40, 88], cream: [226, 206, 188] },
    { sheet: 'special', row: 0, navy: [35, 47, 94], cream: [226, 210, 189] },
    { sheet: 'special', row: 2, navy: [34, 44, 96], cream: [221, 199, 173] },
    { sheet: 'special', row: 3, navy: [40, 49, 95], cream: [228, 212, 194] },
  ])('matches original navy and cream in $sheet row $row', sample => {
    const element = document.createElement('div');
    drawFrame(element, { sheet: sample.sheet, row: sample.row, frame: 0 }, 200, 400);
    const filter = element.style.getPropertyValue('--nyo-art-filter');
    const [, contrast, brightness] = filter.match(/^contrast\(([.\d]+)\) brightness\(([.\d]+)\)$/);
    for (const material of ['navy', 'cream']) {
      const rgb = sample[material].map(value => Math.min(255, Math.max(0, (value - 127.5) * Number(contrast) + 127.5)) * Number(brightness));
      expect(Math.abs(luminance(rgb) - luminance(original[material]))).toBeLessThan(material === 'navy' ? 4 : 6);
    }
  });

  it('resets the palette when returning to original art, preserving opacity and geometry', () => {
    const element = document.createElement('div');
    for (const sheet of ['core', 'special', 'actions', 'extra', 'core']) {
      drawFrame(element, { sheet, row: 0, frame: 0 }, 200, 400, { opacity: .75 });
      const filter = element.style.getPropertyValue('--nyo-art-filter');
      expect(filter).not.toMatch(/NaN|undefined/);
      if (['core', 'extra'].includes(sheet)) expect(filter).toBe('contrast(1) brightness(1)');
      expect(element.style.opacity).toBe('0.75');
      expect(element.style.transform).toContain('translate3d(');
    }
  });

  it('keeps one palette throughout each animation in both themes', () => {
    const element = document.createElement('div');
    for (const [sheet, data] of Object.entries(NYO_SHEETS)) for (const [row, frames] of data.frames.entries()) {
      const filters = new Set();
      for (const theme of ['dark', 'light']) {
        element.className = theme;
        for (const [frame] of frames.entries()) {
          drawFrame(element, { sheet, row, frame }, 200, 400);
          filters.add(element.style.getPropertyValue('--nyo-art-filter'));
        }
      }
      expect(filters.size, `${sheet}/${row}`).toBe(1);
    }
  });
});
