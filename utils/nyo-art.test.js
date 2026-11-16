import { describe, expect, it } from 'vitest';
import { drawFrame, NYO_SHEETS } from './nyo-art';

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
