import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import sheets from './nyo-art-data.json';
import sources from '../assets/nyo-source/frames.json';
import nextConfig from '../next.config';

const root = path.resolve(__dirname, '..');
describe('Nyo published atlases', () => {
  it('uses content-addressed WebP files and limits immutable caching to their URLs', async () => {
    const [rule] = await nextConfig.headers();
    expect(rule.source).toBe('/assets/nyo/:file([a-z]+\\.[a-f0-9]{12}\\.webp)');
    expect(rule.headers).toEqual([{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }]);
    for (const [name, sheet] of Object.entries(sheets)) {
      const hash = createHash('sha256').update(readFileSync(path.join(root, 'public', sheet.url))).digest('hex').slice(0, 12);
      expect(sheet.url).toBe(`/assets/nyo/${name}.${hash}.webp`);
      expect(existsSync(path.join(root, 'assets/nyo-source', path.basename(sources[name].url)))).toBe(true);
      expect(existsSync(path.join(root, 'public', sources[name].url))).toBe(false);
    }
  });
  it('preserves crop extents, calibration and animation identity while keeping packed frames inside their gutters', () => {
    for (const [name, sheet] of Object.entries(sheets)) {
      const source = sources[name], packed = [];
      expect(sheet.unit).toBe(source.unit); expect(sheet.frames).toHaveLength(source.frames.length);
      for (const [row, frames] of sheet.frames.entries()) {
        expect(frames).toHaveLength(source.frames[row].length);
        for (const [frame, data] of frames.entries()) {
          const original = source.frames[row][frame], { rect, sourceRect, ...calibration } = data;
          const { rect: originalRect, ...originalCalibration } = original;
          expect(calibration).toEqual(originalCalibration);
          expect(sourceRect ?? rect).toEqual(originalRect);
          expect(rect.slice(2)).toEqual(originalRect.slice(2));
          const [x, y, width, height] = rect;
          expect(x).toBeGreaterThanOrEqual(sourceRect ? 2 : 0); expect(y).toBeGreaterThanOrEqual(sourceRect ? 2 : 0);
          expect(x + width + (sourceRect ? 2 : 0)).toBeLessThanOrEqual(sheet.width);
          expect(y + height + (sourceRect ? 2 : 0)).toBeLessThanOrEqual(sheet.height);
          if (sourceRect) packed.push({ x: x - 2, y: y - 2, right: x + width + 2, bottom: y + height + 2 });
        }
      }
      for (const [index, a] of packed.entries()) for (const b of packed.slice(index + 1)) {
        expect(a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y).toBe(false);
      }
    }
  });
});
