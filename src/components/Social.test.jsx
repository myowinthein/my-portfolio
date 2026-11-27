import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Social from './Social';
import { socialLinks } from '../config';

describe('Social', () => {
  it('links to the configured URLs with an icon of the configured class', () => {
    render(<Social />);
    expect(screen.getAllByRole('link')).toHaveLength(socialLinks.length);
    socialLinks.forEach(({ link, iconName, label }) => {
      const anchor = document.querySelector(`a[href="${link}"]`);
      expect(screen.getByRole('link', { name: label })).toBe(anchor);
      expect(anchor.querySelector('i')).toHaveAttribute('aria-hidden', 'true');
      expect(anchor.querySelector('i')).toHaveClass(...iconName.split(' '));
    });
  });

  it('keeps ordinary social navigation in the current tab', () => {
    render(<Social />);
    screen.getAllByRole('link').forEach((link) => {
      expect(link).not.toHaveAttribute('target');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    });
  });
});
