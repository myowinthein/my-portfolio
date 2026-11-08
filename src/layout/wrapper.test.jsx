import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Wrapper from './wrapper';

describe('Wrapper', () => {
  it('renders its children without loading CAPTCHA for other sections', () => {
    render(<Wrapper><div>child content</div></Wrapper>);
    expect(screen.getByText('child content')).toBeInTheDocument();
    expect(document.querySelector('script[src*="recaptcha"]')).toBeNull();
  });
});
