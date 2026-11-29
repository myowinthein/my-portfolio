import { afterEach, beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import HomeDark from '../../pages/home-dark';
import HomePage from '../../pages/index';
import { menuLabels } from '../../config';
import { renderWithRouter } from '../../test-utils/renderWithRouter';
import * as sectionComponents from '../../components/sections';

beforeAll(() => Promise.all(Object.values(sectionComponents).map(Component => Component.render.preload())));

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

  it('renders a section link for every menu item', () => {
    renderWithRouter(<HomeDark />);
    Object.values(menuLabels).forEach((label) => {
      expect(screen.getByRole('link', { name: label })).toBeInTheDocument();
    });
  });

  it('keeps the current page active for a modified navigation click', () => {
    const { router } = renderWithRouter(<HomeDark />);
    const home = screen.getByRole('link', { name: menuLabels.home });
    fireEvent.click(screen.getByRole('link', { name: menuLabels.work }), { ctrlKey: true });
    expect(home).toHaveAttribute('aria-current', 'page');
    expect(router.push).not.toHaveBeenCalled();
  });

  it('shows the Work page content after clicking it', async () => {
    const user = userEvent.setup();
    renderWithRouter(<HomePage />);

    await user.click(screen.getByRole('link', { name: menuLabels.work }));

    expect(screen.getByText('selected')).toBeInTheDocument();
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('tracks pointer and keyboard navigation while preserving link focus', async () => {
    const user = userEvent.setup();
    renderWithRouter(<HomeDark />);
    const work = screen.getByRole('link', { name: menuLabels.work });
    const header = work.closest('.header');

    await user.click(work);
    expect(header).toHaveAttribute('data-keyboard-navigation', 'false');
    expect(work).toHaveFocus();

    fireEvent.keyDown(window, { key: 'Meta', metaKey: true });
    fireEvent.keyDown(window, { key: 'Tab', metaKey: true });
    fireEvent.blur(window);
    fireEvent.focus(window);
    expect(header).toHaveAttribute('data-keyboard-navigation', 'false');
    expect(work).toHaveFocus();

    await user.keyboard('{ArrowRight}');
    const profile = screen.getByRole('link', { name: menuLabels.profile });
    expect(header).toHaveAttribute('data-keyboard-navigation', 'true');
    expect(profile).not.toHaveAttribute('aria-current');
    expect(work).toHaveAttribute('aria-current', 'page');
    expect(profile).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(profile).toHaveAttribute('aria-current', 'page');
    expect(header).toHaveAttribute('data-keyboard-navigation', 'true');

    await user.click(screen.getByRole('link', { name: menuLabels.home }));
    expect(header).toHaveAttribute('data-keyboard-navigation', 'false');
    await user.click(screen.getByRole('heading', { level: 1 }));
    await user.keyboard('{Tab}');
    expect(header).toHaveAttribute('data-keyboard-navigation', 'true');
  });

  it('moves focus with arrows, Home and End without opening a page', async () => {
    const user = userEvent.setup();
    const { router } = renderWithRouter(<HomeDark />);
    const home = screen.getByRole('link', { name: menuLabels.home });
    home.focus();

    for (const [key, modifier] of [
      ['ArrowLeft', 'altKey'],
      ['ArrowRight', 'ctrlKey'],
      ['Home', 'metaKey'],
      ['End', 'shiftKey'],
    ]) {
      expect(fireEvent.keyDown(home, { key, [modifier]: true })).toBe(true);
      expect(home).toHaveFocus();
    }

    for (const [key, destination] of [
      ['ArrowUp', 'contact'],
      ['ArrowDown', 'home'],
      ['ArrowRight', 'work'],
      ['ArrowLeft', 'home'],
      ['End', 'contact'],
      ['Home', 'home'],
    ]) {
      await user.keyboard(`{${key}}`);
      expect(screen.getByRole('link', { name: menuLabels[destination] })).toHaveFocus();
      expect(home).toHaveAttribute('aria-current', 'page');
      expect(router.push).not.toHaveBeenCalled();
      expect(window.scrollTo).not.toHaveBeenCalled();
    }
  });

  it('preserves the scroll position when selecting the current section', async () => {
    const user = userEvent.setup();
    renderWithRouter(<HomeDark />);

    await user.click(screen.getByRole('link', { name: menuLabels.home }));

    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it('shows the Contact page content, including Address and Social', async () => {
    const user = userEvent.setup();
    renderWithRouter(<HomeDark />);

    await user.click(screen.getByRole('link', { name: menuLabels.contact }));

    expect(screen.getByRole('heading', { name: 'Contact details' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'YOUR NAME' })).toBeInTheDocument();
  });

  it('shows the About page content after clicking it', async () => {
    const user = userEvent.setup();
    renderWithRouter(<HomeDark />);

    await user.click(screen.getByRole('link', { name: menuLabels.profile }));

    expect(screen.getByText('personal info')).toBeInTheDocument();
    expect(screen.getByText('Technical Skills')).toBeInTheDocument();
  });

  it('shows the Writing page content after clicking it', async () => {
    const user = userEvent.setup();
    renderWithRouter(<HomeDark />);

    await user.click(screen.getByRole('link', { name: menuLabels.writing }));

    expect(screen.getByRole('heading', { level: 1, name: 'My Articles' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Visit my Medium profile' })).toBeInTheDocument();
  });

  it('selects Work and opens the project from a legacy shared URL', () => {
    renderWithRouter(<HomeDark />, { project: 'job-buddy' });
    expect(screen.getByRole('link', { name: menuLabels.work })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('dialog', { name: 'Job Buddy' })).toBeInTheDocument();
  });
});
