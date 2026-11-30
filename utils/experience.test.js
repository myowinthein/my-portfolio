import { describe, it, expect } from 'vitest';
import { experienceYears } from './experience';

describe('experienceYears', () => {
  it('defaults gap years to zero', () => {
    const now = new Date(2026, 0, 1);
    expect(experienceYears(2013, undefined, now)).toBe(13);
  });

  it('bumps by one when the year rolls over', () => {
    expect(experienceYears(2013, 1, new Date(2026, 11, 31, 23, 59, 59))).toBe(12);
    expect(experienceYears(2013, 1, new Date(2027, 0, 1))).toBe(13);
  });
});
