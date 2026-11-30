import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import Education from './Education';

describe('Education', () => {
  it('renders every education entry', () => {
    render(<Education />);
    expect(screen.getByText('BSc (Hons) Computing, First Class Honours')).toBeInTheDocument();
    expect(screen.getByText('Certified Laravel Developer')).toBeInTheDocument();
    expect(screen.getByText('Level 5 Diploma in Computing')).toBeInTheDocument();
    expect(screen.getByText('Bachelor of Technology in Electrical Power Engineering')).toBeInTheDocument();
    const diploma = screen.getByText('Level 5 Diploma in Computing').closest('.edu-row');
    expect(within(diploma).getByText('Diploma')).toBeInTheDocument();
  });

  it('only renders a details paragraph when details is non-empty', () => {
    render(<Education />);

    const noDetailsEntry = screen
      .getByText('Bachelor of Technology in Electrical Power Engineering')
      .closest('.edu-row');
    expect(noDetailsEntry.querySelector('.edu-row__detail')).toBeNull();
  });

  it('only renders a certificate verification link when a destination is present', () => {
    render(<Education />);
    const links = screen.getAllByRole('link', { name: 'Verify certificate' });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute(
      'href',
      'https://verifier.certificationforlaravel.org/bbc220bc-7159-4ff9-baf7-6289f3dcf4d3'
    );
  });
});
