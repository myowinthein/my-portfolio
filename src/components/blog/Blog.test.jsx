import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import useData from '../../hooks/useData';
import Blog from './Blog';

vi.mock('../../hooks/useData');

const baseState = {
  blogsData: [],
  isLoading: false,
  singleData: {},
  isOpen: false,
  setIsOpen: vi.fn(),
  handleBlogsData: vi.fn(),
};

beforeEach(() => {
  useData.mockReturnValue(baseState);
});

describe('Blog', () => {
  it('shows a loading spinner while isLoading is true', () => {
    useData.mockReturnValue({ ...baseState, isLoading: true });
    render(<Blog />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading articles...');
  });

  it('renders a card for each blog post once loaded', () => {
    useData.mockReturnValue({
      ...baseState,
      blogsData: [
        {
          id: '1', title: 'Post One', preview: 'Preview one', img: '/a.png',
          date: '5 Mar 2026, 12:00 PM', dateTime: '2026-03-05T12:00:00Z',
        },
        { id: '2', title: 'Post Two', preview: 'Preview two', img: '/b.png' },
      ],
    });
    render(<Blog />);
    expect(screen.getByText('Post One')).toBeInTheDocument();
    expect(screen.getByText('Post Two')).toBeInTheDocument();
    expect(screen.getByText('Preview one')).toBeInTheDocument();
    expect(screen.getByText('5 Mar 2026, 12:00 PM')).toHaveAttribute('datetime', '2026-03-05T12:00:00Z');
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Medium' })).toBeInTheDocument();
  });

  it('reveals the remaining articles and keeps them available after closing a dialog', async () => {
    const blogsData = Array.from({ length: 10 }, (_, index) => ({
      id: `post-${index + 1}`, link: `https://medium.com/post-${index + 1}`, title: `Post ${index + 1}`, preview: 'Preview',
    }));
    const state = { ...baseState, blogsData, singleData: blogsData[9] };
    useData.mockReturnValue(state);
    const { rerender } = render(<Blog />);
    const user = userEvent.setup();

    expect(screen.getAllByRole('article')).toHaveLength(6);
    expect(screen.queryByRole('link', { name: 'Post 7' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Medium' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Load more' }));
    expect(screen.getAllByRole('article')).toHaveLength(10);
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Post 7' })).toHaveFocus();
    expect(screen.getByRole('link', { name: 'Medium' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Post 10' }));
    expect(state.handleBlogsData).toHaveBeenCalledWith('post-10');
    useData.mockReturnValue({ ...state, isOpen: true });
    rerender(<Blog />);
    await user.keyboard('{Escape}');
    useData.mockReturnValue(state);
    rerender(<Blog />);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getAllByRole('article')).toHaveLength(10);
    expect(screen.getByRole('link', { name: 'Post 10' })).toHaveFocus();
  });

  it('keeps keyboard focus through a failed retry and moves it to the first article after success', async () => {
    const retryBlogs = vi.fn();
    const failed = { ...baseState, hasError: true, retryBlogs };
    const pending = { ...baseState, isLoading: true, retryBlogs };
    useData.mockReturnValue(failed);
    const { rerender } = render(<Blog />);
    const user = userEvent.setup();
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t load articles.');
    const retry = screen.getByRole('button', { name: 'Try again' });
    retry.focus();
    retryBlogs.mockImplementation(() => {
      useData.mockReturnValue(pending);
      rerender(<Blog />);
    });
    await user.keyboard('{Enter}');
    const loading = screen.getByRole('status');
    expect(loading).toHaveTextContent('Loading articles...');
    expect(loading.parentElement).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(retryBlogs).toHaveBeenCalledTimes(1);

    useData.mockReturnValue(failed);
    rerender(<Blog />);
    expect(screen.getByRole('button', { name: 'Try again' })).toHaveFocus();
    await user.keyboard('{Enter}');

    useData.mockReturnValue({
      ...baseState,
      blogsData: [{ id: 'first', title: 'First article', link: 'https://medium.com/first', preview: 'Preview' }],
    });
    rerender(<Blog />);
    expect(screen.getByRole('link', { name: 'First article' })).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });

  it('shows an empty-feed message after a successful empty response', () => {
    render(<Blog />);
    expect(screen.getByRole('status')).toHaveTextContent('No articles available.');
    expect(screen.getByRole('link', { name: 'Visit my Medium profile' })).toBeInTheDocument();
  });

  it('opens by keyboard, focuses the article title, and returns focus after Escape', async () => {
    const post = { id: 'keyboard', link: 'https://medium.com/keyboard', title: 'Keyboard article', preview: 'Preview', description: '<p>Body</p>' };
    const handleBlogsData = vi.fn();
    const setIsOpen = vi.fn();
    const closed = { ...baseState, blogsData: [post], handleBlogsData, setIsOpen, singleData: post };
    useData.mockReturnValue(closed);
    const { rerender } = render(<Blog />);
    const user = userEvent.setup();
    const trigger = screen.getByRole('link', { name: post.title });
    trigger.focus();
    await user.keyboard('{Enter}');
    expect(handleBlogsData).toHaveBeenCalledWith(post.id);
    useData.mockReturnValue({ ...closed, isOpen: true });
    rerender(<Blog />);
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: post.title })).toHaveFocus());
    await user.keyboard('{Escape}');
    expect(setIsOpen).toHaveBeenCalledWith(false);
    useData.mockReturnValue(closed);
    rerender(<Blog />);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it('shows the article date, tags and source while omitting the byline', () => {
    useData.mockReturnValue({
      ...baseState,
      isOpen: true,
      singleData: {
        title: 'My Post',
        author: 'Martin',
        date: '5 Mar 2026, 12:00 PM',
        dateTime: '2026-03-05T12:00:00Z',
        tags: ['Backend', 'AWS'],
        description: '<p>Hello</p>',
        link: 'https://myowinthein.medium.com/my-post',
      },
    });
    render(<Blog />);

    expect(screen.getByRole('dialog', { name: 'My Post' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'My Post' })).toBeInTheDocument();
    expect(screen.queryByText('Martin')).not.toBeInTheDocument();
    expect(screen.getByText('5 Mar 2026, 12:00 PM')).toHaveAttribute('datetime', '2026-03-05T12:00:00Z');
    expect(screen.getByText('#Backend')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Read on Medium' })).toHaveAttribute(
      'href',
      'https://myowinthein.medium.com/my-post'
    );
  });

  it('calls setIsOpen(false) when the modal close button is clicked', async () => {
    const setIsOpen = vi.fn();
    useData.mockReturnValue({
      ...baseState,
      isOpen: true,
      singleData: { title: 'My Post' },
      setIsOpen,
    });
    const user = userEvent.setup();
    render(<Blog />);

    await user.click(screen.getByRole('button', { name: 'Close article' }));
    expect(setIsOpen).toHaveBeenCalledWith(false);
  });

  it('strips a Medium tracking-pixel image from the open excerpt on first open', () => {
    // Regression test: react-modal mounts its portal content one render
    // after Blog's own effects run, so a plain useEffect([isOpen, singleData])
    // alone would miss this on the actual first open (excerptRef.current was
    // still null when it fired). The callback ref (setExcerptRef) is what
    // makes this synchronous.
    useData.mockReturnValue({
      ...baseState,
      isOpen: true,
      singleData: {
        title: 'My Post',
        description: '<p>Hello</p><img src="https://medium.com/_/stat?x=1">',
      },
    });
    render(<Blog />);

    const dialog = screen.getByRole('dialog', { name: 'My Post' });
    expect(within(dialog).getByText('Hello')).toBeInTheDocument();
    expect(dialog.querySelector('img[src*="medium.com/_/stat"]')).toBeNull();
  });

  it('strips a Medium tracking-pixel image when switching to a new post while already open', () => {
    useData.mockReturnValue({
      ...baseState,
      isOpen: true,
      singleData: { title: 'First Post', description: '<p>First</p>' },
    });
    const { rerender } = render(<Blog />);

    useData.mockReturnValue({
      ...baseState,
      isOpen: true,
      singleData: {
        title: 'Second Post',
        description: '<p>Second</p><img src="https://medium.com/_/stat?x=2">',
      },
    });
    rerender(<Blog />);

    const dialog = screen.getByRole('dialog', { name: 'Second Post' });
    expect(within(dialog).getByText('Second')).toBeInTheDocument();
    expect(dialog.querySelector('img[src*="medium.com/_/stat"]')).toBeNull();
  });

  it('sanitizes the open post description before rendering it', () => {
    useData.mockReturnValue({
      ...baseState,
      isOpen: true,
      singleData: {
        title: 'My Post',
        description: '<p>Hello</p><script>alert(1)</script><img src="x.png" onerror="alert(2)">',
      },
    });
    render(<Blog />);

    expect(document.querySelector('script')).toBeNull();
    expect(document.querySelector('img[src="x.png"]')).not.toHaveAttribute('onerror');
  });
  it('keeps feed references in the current tab and resolves them against the source article', () => {
    useData.mockReturnValue({
      ...baseState,
      isOpen: true,
      singleData: {
        title: 'My Post',
        link: 'https://medium.com/@writer/article',
        description: '<p>Read <a href="/guide" target="_blank">the guide</a>, <a href="#part">this section</a> or <a href="mailto:writer@example.com">email the writer</a>.</p>',
      },
    });
    render(<Blog />);
    const guide = screen.getByRole('link', { name: 'the guide' });
    expect(guide).toHaveAttribute('href', 'https://medium.com/guide');
    expect(guide).not.toHaveAttribute('target');
    expect(guide.querySelector('.article-external-icon')).toHaveAttribute('aria-hidden', 'true');
    const section = screen.getByRole('link', { name: 'this section' });
    expect(section).toHaveAttribute('href', '#part');
    expect(section.querySelector('.article-external-icon')).toBeNull();
    const email = screen.getByRole('link', { name: 'email the writer' });
    expect(email).toHaveAttribute('href', 'mailto:writer@example.com');
    expect(email.querySelector('.article-external-icon')).toBeNull();
  });

});
