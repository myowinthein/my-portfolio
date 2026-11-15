import { describe, it, expect } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Portfolio from './Portfolio';
import { projectEntries } from './projectEntries';
import { projectSlugs } from './projectSlugs';
import { totalDeliveredProjects } from '../../config';
import { renderWithRouter } from '../../test-utils/renderWithRouter';

const renderPortfolio = (query) => renderWithRouter(<Portfolio />, query);
const educationProject = () => within(screen.getByRole('tabpanel', { name: 'Education' }))
  .getByRole('link', { name: 'StudyMe Portal', exact: true });

describe('Portfolio', () => {
  it('renders a tab for every portfolio category', () => {
    renderPortfolio();
    expect(screen.getByRole('tab', { name: 'Education' })).toHaveAttribute('data-nyo-platform');
    expect(screen.getByRole('tab', { name: 'Commerce Platforms' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Government Systems' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Community Platforms' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Business Applications' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Side Projects & Hackathons' })).toBeInTheDocument();
  });

  it('shows the first category\'s projects by default, with no modal open', () => {
    renderPortfolio();
    expect(educationProject()).toBeInTheDocument();
    expect(document.body.querySelector('.modal_portfolio')).toBeNull();
  });

  it('opens the modal for the clicked project, then closes it', async () => {
    const user = userEvent.setup();
    renderPortfolio();

    await user.click(educationProject());

    expect(document.body.querySelector('.modal_portfolio')).not.toBeNull();
    expect(within(screen.getByRole('dialog')).getByRole('heading', { name: 'StudyMe Portal' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close modal' }));
    expect(document.body.querySelector('.modal_portfolio')).toBeNull();
  });

  it('opens a project via keyboard (Enter)', async () => {
    const user = userEvent.setup();
    renderPortfolio();

    educationProject().focus();
    await user.keyboard('{Enter}');

    expect(document.body.querySelector('.modal_portfolio')).not.toBeNull();
  });

  it('keeps the category picker and category tabs synchronized', async () => {
    const user = userEvent.setup();
    renderPortfolio();
    const picker = screen.getByRole('combobox', { name: 'Category' });

    await user.selectOptions(picker, '2');
    expect(screen.getByRole('tab', { name: 'Government Systems' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('YCDC Business License System')).toBeInTheDocument();
    expect(within(screen.getByRole('tabpanel', { name: 'Government Systems' })).queryByText('StudyMe Portal')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Commerce Platforms' }));
    expect(picker).toHaveValue('1');
    expect(screen.getByText('FastForward')).toBeInTheDocument();
  });

  it.each(['Escape', 'close button', 'backdrop'])('returns focus to the project after closing via %s', async (method) => {
    const user = userEvent.setup();
    renderPortfolio();
    const project = educationProject();
    await user.click(project);

    if (method === 'Escape') await user.keyboard('{Escape}');
    else if (method === 'close button') await user.click(screen.getByRole('img', { name: 'close icon' }).closest('button'));
    else await user.click(screen.getByRole('button', { name: 'Close modal' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(project).toHaveFocus();
  });

  it('assigns unique permanent slugs to every project', () => {
    expect(new Set(projectEntries.map((entry) => entry.slug)).size).toBe(projectEntries.length);
    expect(projectEntries.every((entry) => /^[a-z0-9-]+$/.test(entry.slug))).toBe(true);
    expect(projectEntries.map(entry => entry.slug).sort()).toEqual(Object.values(projectSlugs).sort());
    expect(totalDeliveredProjects).toBe(projectEntries.length);
  });

  it('opens a shared project and its category, then replaces the URL when closed', async () => {
    const user = userEvent.setup();
    const { router } = renderPortfolio({ project: 'job-buddy', source: 'resume' });
    expect(screen.getByRole('dialog', { name: 'Job Buddy' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Side Projects & Hackathons' })).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{Escape}');
    expect(router.replace).toHaveBeenCalled();
    expect(router.query).toEqual({ source: 'resume' });
    expect(router.back).not.toHaveBeenCalled();
    expect(within(screen.getByRole('tabpanel', { name: 'Side Projects & Hackathons' }))
      .getByRole('link', { name: 'Job Buddy', exact: true })).toHaveFocus();
  });

  it('restores a project through Back and Forward', async () => {
    const user = userEvent.setup();
    const { router } = renderPortfolio();
    expect(educationProject()).toHaveAttribute('href', '/work/studyme-portal');
    await user.click(educationProject());
    expect(router.query.project).toBe('studyme-portal');

    act(() => router.back());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    act(() => router.forward());
    expect(screen.getByRole('dialog', { name: 'StudyMe Portal' })).toBeInTheDocument();
  });

  it('keeps focus in the project if closing its URL is cancelled', async () => {
    const user = userEvent.setup();
    const { router } = renderPortfolio({ project: 'job-buddy' });
    router.replace.mockResolvedValueOnce(false);
    const close = screen.getByRole('img', { name: 'close icon' }).closest('button');
    await user.click(close);
    expect(screen.getByRole('dialog', { name: 'Job Buddy' })).toBeInTheDocument();
    expect(close).toHaveFocus();
  });

  it.each(['missing-project', ['studyme-portal', 'job-buddy']])('ignores an unknown or repeated project query %s', (project) => {
    renderPortfolio({ project });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders each project once in the selected category', () => {
    renderPortfolio();
    const projects = projectEntries.filter((entry) => entry.categoryIndex === 0);
    expect(screen.queryByRole('region', { name: 'Featured projects' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(projects.length);
    projects.forEach((entry) => {
      expect(screen.getByRole('link', { name: entry.project.product, exact: true }))
        .toHaveAttribute('href', `/work/${entry.slug}`);
    });
  });
});
