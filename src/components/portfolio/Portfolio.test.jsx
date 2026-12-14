import { describe, it, expect, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRouter } from 'next/router';
import Portfolio from './Portfolio';
import { projectEntries } from './projectEntries';
import { projectSlugs } from './projectSlugs';
import { totalDeliveredProjects } from '../../config';
import { renderWithRouter } from '../../test-utils/renderWithRouter';
import * as projectMedia from './projectMedia';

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

  it('opens a project via keyboard (Enter)', async () => {
    const user = userEvent.setup();
    renderPortfolio();

    educationProject().focus();
    await user.keyboard('{Enter}');

    expect(document.body.querySelector('.modal_portfolio')).not.toBeNull();
  });

  it('places StudyMe previews in the header and its approved technologies beneath the attributes', async () => {
    const user = userEvent.setup();
    renderPortfolio();
    await user.click(educationProject());

    const dialog = screen.getByRole('dialog');
    const previews = within(dialog).getByRole('navigation', { name: 'Preview' });
    expect(previews.closest('header')).toContainElement(within(dialog).getByRole('heading', { name: 'StudyMe Portal' }));
    expect(within(previews).getAllByRole('link').map(link => link.textContent)).toEqual(['Web', 'Android', 'iOS']);
    const technology = within(dialog).getByText('Technology').closest('div');
    expect(technology.parentElement).toHaveClass('portfolio-details-grid');
    expect(technology).toHaveClass('portfolio-technology-field');
    expect(within(technology).getAllByRole('listitem').map(tag => tag.textContent)).toEqual([
      'Laravel', 'React', 'PostgreSQL', 'Redis', 'AWS', 'GitHub Actions',
    ]);
    expect(within(technology).queryByRole('link')).not.toBeInTheDocument();
    expect(within(technology).queryByRole('button')).not.toBeInTheDocument();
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

  it('shows the approved artwork on the Job Buddy card', async () => {
    const user = userEvent.setup();
    renderPortfolio();
    await user.click(screen.getByRole('tab', { name: 'Side Projects & Hackathons' }));

    const card = screen.getByRole('link', { name: 'Job Buddy', exact: true });
    expect(within(card).getByRole('img', { name: 'Job Buddy' })).toHaveAttribute(
      'src',
      expect.stringMatching(/job_buddy\/job-buddy-banner\.png$/),
    );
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

  it('closes a directly linked project and focuses its card on Work', async () => {
    function WorkPage() {
      const { query } = useRouter();
      return <Portfolio initialProject={query.project} />;
    }

    const user = userEvent.setup();
    const { router } = renderWithRouter(<WorkPage />, '/work/job-buddy');
    expect(screen.getByRole('dialog', { name: 'Job Buddy' })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(router.replace).toHaveBeenCalledExactlyOnceWith('/work', undefined, { scroll: false });
    expect(router.asPath).toBe('/work');
    expect(router.back).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Side Projects & Hackathons' })).toHaveAttribute('aria-selected', 'true');
    const panel = screen.getByRole('tabpanel', { name: 'Side Projects & Hackathons' });
    expect(within(panel).getByRole('link', { name: 'Job Buddy', exact: true })).toHaveFocus();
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

  it('browses related projects and closes back to the grid in one step', async () => {
    const user = userEvent.setup();
    const { router } = renderPortfolio();
    await user.click(educationProject());

    await user.click(within(screen.getByRole('dialog')).getByRole('link', { name: /Next project.*Wellspring Portal/ }));
    expect(router.asPath).toBe('/work/wellspring-portal');
    expect(within(screen.getByRole('dialog')).getByRole('heading', { name: 'Wellspring Portal' })).toHaveFocus();

    await user.click(within(screen.getByRole('dialog')).getByRole('link', { name: /Next project.*Tavis/ }));
    expect(screen.getByRole('dialog', { name: 'Tavis' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.back).toHaveBeenCalledTimes(1);

    act(() => router.forward());
    expect(screen.getByRole('dialog', { name: 'Tavis' })).toBeInTheDocument();
  });

  it('keeps the dialog frame while keyboard-activated project links wrap across categories', async () => {
    const user = userEvent.setup();
    const { router } = renderPortfolio({ project: 'studyme-portal' });
    const frame = document.querySelector('.modal__content');
    await user.tab();
    expect(within(frame).getByRole('link', { name: /Previous project.*Data 4 Change/ })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(router.asPath).toBe('/work/data-4-change');
    expect(document.querySelector('.modal__content')).toBe(frame);
    expect(within(screen.getByRole('dialog')).getByRole('heading', { name: 'Data 4 Change' })).toHaveFocus();
    expect(document.querySelector('.portfolio-gallery-count')).toHaveTextContent(/^1 \/ /);
    within(frame).getByRole('link', { name: /Next project.*StudyMe Portal/ }).focus();
    await user.keyboard('{Enter}');
    expect(router.asPath).toBe('/work/studyme-portal');
    expect(screen.getByRole('tab', { name: 'Education' })).toHaveAttribute('aria-selected', 'true');
    expect(document.body.style.overflow).toBe('hidden');
  });

  it.each([false, new Error('Route cancelled')])('guards pending navigation and recovers after %s', async (result) => {
    const user = userEvent.setup();
    const { router } = renderPortfolio({ project: 'studyme-portal' });
    let settle;
    router.replace.mockImplementationOnce(() => new Promise((resolve, reject) => {
      settle = () => result instanceof Error ? reject(result) : resolve(result);
    }));
    const dialog = within(screen.getByRole('dialog'));
    const next = dialog.getByRole('link', { name: /Next project.*Wellspring Portal/ });
    await user.click(next);
    await user.click(next);
    await user.click(dialog.getByRole('link', { name: /Previous project/ }));
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-busy', 'true');
    await act(async () => settle());
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-busy', 'false');
    await user.click(next);
    expect(screen.getByRole('dialog', { name: 'Wellspring Portal' })).toBeInTheDocument();
  });

  it('does not navigate after the dialog closes while its next image is preparing', async () => {
    let finish;
    const preparation = new Promise(resolve => { finish = resolve; });
    const prepare = vi.spyOn(projectMedia, 'prepareProjectMedia').mockReturnValue(preparation);
    try {
      const user = userEvent.setup();
      const { router } = renderPortfolio({ project: 'studyme-portal' });
      screen.getByRole('link', { name: /Next project/ }).focus();
      await user.keyboard('{Enter}{Escape}');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      await act(async () => finish());
      await waitFor(() => expect(router.replace).toHaveBeenCalledTimes(1));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    } finally {
      prepare.mockRestore();
    }
  });

  it.each([
    ['studyme-portal', 'data-4-change', 'wellspring-portal'],
    ['data-4-change', 'vote-for-change', 'studyme-portal'],
    ['chance-myanmar', 'tavis', 'fastforward'],
    ['recycle-myanmar', 'ycdc-document-locator-system', 'fni-internal-portal'],
  ])('uses the full project order and wraps at its boundaries for %s', (project, previous, next) => {
    renderPortfolio({ project });
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByRole('link', { name: /Previous project/ })).toHaveAttribute('href', `/work/${previous}`);
    expect(dialog.getByRole('link', { name: /Next project/ })).toHaveAttribute('href', `/work/${next}`);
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
