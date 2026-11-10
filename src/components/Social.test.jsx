import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Social from './Social';
import { socialLinks } from '../config';

describe('Social', () => {
  it('renders a link for every configured social entry', () => {
    render(<Social />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(socialLinks.length);
  });

  it('links to the configured URLs with an icon of the configured class', () => {
    render(<Social />);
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
