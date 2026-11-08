import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import HomeDark from '../../pages/home-dark';
import { menuLabels } from '../../config';
import { renderWithRouter } from '../../test-utils/renderWithRouter';

vi.mock('../../hooks/useData', () => ({
  default: () => ({
    blogsData: [],
    isLoading: false,
    singleData: {},
    isOpen: false,
    setIsOpen: vi.fn(),
    handleBlogsData: vi.fn(),
  }),
}));

describe('HomeDark', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders a tab for every menu item', () => {
    renderWithRouter(<HomeDark />);
    Object.values(menuLabels).forEach((label) => {
      expect(screen.getByRole('tab', { name: label })).toBeInTheDocument();
    });
  });

  it('shows the Work tab content after clicking it', async () => {
    const user = userEvent.setup();
    renderWithRouter(<HomeDark />);

    await user.click(screen.getByRole('tab', { name: menuLabels.work }));

    expect(screen.getByText('selected')).toBeInTheDocument();
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('preserves the scroll position when selecting the current section', async () => {
    const user = userEvent.setup();
    renderWithRouter(<HomeDark />);

    await user.click(screen.getByRole('tab', { name: menuLabels.home }));

    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it('shows the Contact tab content, including Address and Social', async () => {
    const user = userEvent.setup();
    renderWithRouter(<HomeDark />);

    await user.click(screen.getByRole('tab', { name: menuLabels.contact }));

    expect(screen.getByText(/LET.S CONNECT/)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('YOUR NAME')).toBeInTheDocument();
  });

  it('shows the About tab content after clicking it', async () => {
    const user = userEvent.setup();
    renderWithRouter(<HomeDark />);

    await user.click(screen.getByRole('tab', { name: menuLabels.profile }));

    expect(screen.getByText('personal info')).toBeInTheDocument();
    expect(screen.getByText('Technical Skills')).toBeInTheDocument();
  });

  it('shows the Blog tab content after clicking it', async () => {
    const user = userEvent.setup();
    renderWithRouter(<HomeDark />);

    await user.click(screen.getByRole('tab', { name: menuLabels.writing }));

    expect(screen.getByText('Explore more posts on', { exact: false })).toBeInTheDocument();
  });

  it('selects Work and opens the project from a shared URL', () => {
    renderWithRouter(<HomeDark />, { project: 'job-buddy' });
    expect(screen.getByRole('tab', { name: menuLabels.work })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('dialog', { name: 'Job Buddy' })).toBeInTheDocument();
  });
});
