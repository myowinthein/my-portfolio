import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Experience from './Experience';

describe('Experience', () => {
  it('shows only the first 3 companies by default', () => {
    render(<Experience />);
    expect(screen.getByRole('heading', { name: 'StudyMe (Australia)', exact: true })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Snappymob (Malaysia)', exact: true })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Nexlabs', exact: true })).toBeInTheDocument();
    expect(screen.queryByText(/Global Wave Technology/)).not.toBeInTheDocument();
    expect(screen.getByText('Show earlier experience')).toBeInTheDocument();
  });

  it('reveals earlier experience after clicking the toggle button', async () => {
    const user = userEvent.setup();
    render(<Experience />);

    await user.click(screen.getByText('Show earlier experience'));

    expect(screen.getByText(/Global Wave Technology/)).toBeInTheDocument();
    expect(screen.getByText('Show less experience')).toBeInTheDocument();
  });

  it('renders every position held at a multi-position company', () => {
    render(<Experience />);
    expect(screen.getByText('Head of Engineering (FastForward, an e-commerce initiative)')).toBeInTheDocument();
    expect(screen.getByText('Frontend & CMS Team Lead')).toBeInTheDocument();
    expect(screen.getByText('Senior Full Stack Developer')).toBeInTheDocument();
    expect(screen.getByText('Senior PHP Developer')).toBeInTheDocument();
  });

  it('collapses back to 3 companies after toggling twice', async () => {
    const user = userEvent.setup();
    render(<Experience />);

    await user.click(screen.getByText('Show earlier experience'));
    await user.click(screen.getByText('Show less experience'));

    expect(screen.queryByText(/Global Wave Technology/)).not.toBeInTheDocument();
    expect(screen.getByText('Show earlier experience')).toBeInTheDocument();
  });

  it('expands each company independently and keeps its authored details', async () => {
    const user = userEvent.setup();
    render(<Experience />);
    const studyMe = screen.getByRole('heading', { name: /StudyMe/ }).closest('li');
    const nexLabs = screen.getByRole('heading', { name: /Nexlabs/ }).closest('li');
    const studyButton = within(studyMe).getByRole('button', { name: 'Show details' });
    const studyDetails = document.getElementById(studyButton.getAttribute('aria-controls'));
    expect(studyDetails.children).toHaveLength(4);
    expect(studyButton).toHaveAttribute('aria-expanded', 'false');
    expect(studyButton).toHaveAccessibleDescription(/StudyMe/);
    expect(within(studyMe).getByText('Bangkok, Thailand (Remote)')).toBeInTheDocument();

    await user.click(studyButton);
    expect(studyDetails.children).toHaveLength(11);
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

  it('announces company expansion and identifies its controlled list', async () => {
    const user = userEvent.setup();
    render(<Experience />);
    const button = screen.getByRole('button', { name: 'Show earlier experience' });
    const list = document.getElementById(button.getAttribute('aria-controls'));
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(list.children).toHaveLength(3);
    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(list.children).toHaveLength(4);
  });
});
