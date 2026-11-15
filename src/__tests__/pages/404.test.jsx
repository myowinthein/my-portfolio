import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import NotFound from '../../pages/404';

describe('404', () => {
  it('renders the not-found message and a link back home', () => {
    render(<NotFound />);
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByText('404')).toBeInTheDocument();
    expect(screen.getByText('The page you are looking for could not be found.')).toBeInTheDocument();
    const homeLink = screen.getByRole('link', { name: 'BACK TO HOME' });
    expect(homeLink).toHaveAttribute('href', '/');
    expect(homeLink).toHaveClass('button');
  });
});
