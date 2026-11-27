import { afterEach, expect, it, vi } from 'vitest';
import { prepareProjectMedia } from './projectMedia';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each([
  ['fails', () => Promise.reject(new Error('Image failed to load'))],
  ['times out', () => new Promise(() => {})],
])('retries an image decode that %s and reuses the successful retry', async (outcome, firstDecode) => {
  vi.useFakeTimers();
  const decode = vi.fn().mockImplementationOnce(firstDecode).mockResolvedValue(undefined);
  vi.stubGlobal('Image', class {
    decode() { return decode(); }
  });
  const project = { banner: `/test-poster-${outcome}.webp` };

  const attempts = [prepareProjectMedia(project), prepareProjectMedia(project)];
  expect(decode).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1200);
  await Promise.all(attempts);

  await prepareProjectMedia(project);
  expect(decode).toHaveBeenCalledTimes(2);
  await prepareProjectMedia(project);
  expect(decode).toHaveBeenCalledTimes(2);
});
