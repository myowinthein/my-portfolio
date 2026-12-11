import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Experience from './Experience';

describe('Experience', () => {
  it('renders every position held at a multi-position company', async () => {
    const user = userEvent.setup();
    render(<Experience />);
    await user.click(screen.getByRole('button', { name: 'Show earlier experience' }));
    expect(screen.getByText('Head of Engineering (FastForward, an e-commerce venture)')).toBeInTheDocument();
    expect(screen.getByText('Frontend & CMS Team Lead')).toBeInTheDocument();
    expect(screen.getByText('Senior Full Stack Developer')).toBeInTheDocument();
    expect(screen.getByText('Senior PHP Developer')).toBeInTheDocument();
  });

  it('expands each company independently and keeps its authored details', async () => {
    const user = userEvent.setup();
    render(<Experience />);
    const studyMe = screen.getByRole('heading', { name: /StudyMe/ }).closest('li');
    await user.click(screen.getByRole('button', { name: 'Show earlier experience' }));
    const nexLabs = screen.getByRole('heading', { name: /Nexlabs/ }).closest('li');
    const studyButton = within(studyMe).getByRole('button', { name: 'Show details' });
    const studyDetails = document.getElementById(studyButton.getAttribute('aria-controls'));
    expect(studyDetails.children).toHaveLength(4);
    expect(studyButton).toHaveAttribute('aria-expanded', 'false');
    expect(studyButton).toHaveAccessibleDescription(/StudyMe/);
    expect(within(studyMe).getByText('Bangkok, Thailand (Remote)')).toBeInTheDocument();

    await user.click(studyButton);
    expect(studyDetails.children).toHaveLength(7);
    expect(studyButton).toHaveAccessibleName('Hide details');
    expect(studyButton).toHaveAttribute('aria-expanded', 'true');
    expect(within(nexLabs).getByRole('button', { name: 'Show details' })).toHaveAttribute('aria-expanded', 'false');

    await user.click(studyButton);
    expect(studyDetails.children).toHaveLength(4);
    expect(studyButton).toHaveFocus();
    expect(within(studyMe).getByRole('heading', { name: /StudyMe/ }).compareDocumentPosition(
      within(studyMe).getByRole('heading', { name: 'Technical Lead' })
    ) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('expands and collapses the earlier companies with an accessible toggle', async () => {
    const user = userEvent.setup();
    render(<Experience />);
    const button = screen.getByRole('button', { name: 'Show earlier experience' });
    const list = document.getElementById(button.getAttribute('aria-controls'));
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(list.children).toHaveLength(3);
    expect(within(list).getAllByRole('heading', { level: 4 }).map(heading => heading.textContent)).toEqual([
      'Independent Software Projects', 'StudyMe (Australia)', 'Snappymob (Malaysia)',
    ]);
    expect(within(list).queryByText(/Global Wave Technology/)).not.toBeInTheDocument();

    await user.click(button);
    expect(button).toHaveAccessibleName('Show less experience');
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(list.children).toHaveLength(5);
    expect(within(list).getByText(/Global Wave Technology/)).toBeInTheDocument();

    await user.click(button);
    expect(button).toHaveAccessibleName('Show earlier experience');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(list.children).toHaveLength(3);
    expect(within(list).queryByText(/Global Wave Technology/)).not.toBeInTheDocument();
  });
});
