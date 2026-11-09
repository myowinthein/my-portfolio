import { afterEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import About from './index';
import { resumeURL } from '../../config';

describe('About', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('renders the section headings and composed sub-sections', () => {
    render(<About />);
    expect(screen.getByText('personal info')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Experience' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Technical Skills' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Education & Certifications' })).toBeInTheDocument();
  });

  it('links the resume button to the configured resume URL', () => {
    render(<About />);
    expect(screen.getByText('View Resume').closest('a')).toHaveAttribute('href', resumeURL);
  });

  it.each([false, true])('moves focus to the selected section with reduced motion %s', async (reducedMotion) => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: reducedMotion }));
    const user = userEvent.setup();
    render(<About />);
    const heading = screen.getByRole('heading', { name: 'Technical Skills' });
    heading.scrollIntoView = vi.fn();

    await user.click(screen.getByRole('button', { name: 'Technical Skills' }));

    expect(heading).toHaveFocus();
    expect(heading.scrollIntoView).toHaveBeenCalledWith({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  });
});
