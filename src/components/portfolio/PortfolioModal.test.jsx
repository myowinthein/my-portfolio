import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PortfolioModal from './PortfolioModal';

const baseProject = {
  product: 'Job Buddy',
  company: 'Acme Co',
  role: 'Technical Lead',
  description: ['First paragraph.', 'Second paragraph.'],
  media: [{ url: '/media/1.webp', type: 'image' }],
};

describe('PortfolioModal', () => {
  it('renders the project details, filling missing fields with N/A', () => {
    render(
      <PortfolioModal
        modalCategory="SaaS"
        modalProject={baseProject}
        setGetModal={vi.fn()}
      />
    );

    expect(screen.getByRole('heading', { name: 'Job Buddy' })).toBeInTheDocument();
    expect(screen.getByText('Acme Co')).toBeInTheDocument();
    expect(screen.getByText('Technical Lead')).toBeInTheDocument();
    expect(screen.getByText('Technical Lead').closest('.modal__details')).not.toBeNull();
    expect(screen.getAllByText('N/A')).toHaveLength(2); // industry, type
    expect(screen.queryByRole('navigation', { name: 'Preview' })).not.toBeInTheDocument();
    expect(screen.getByText('First paragraph.')).toBeInTheDocument();
    expect(screen.getByText('Second paragraph.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'My contribution' })).toBeInTheDocument();
  });

  it('focuses the project title in a header outside the scrolling body', () => {
    render(<PortfolioModal modalCategory="SaaS" modalProject={baseProject} setGetModal={vi.fn()} />);
    const title = screen.getByRole('heading', { name: 'Job Buddy' });
    expect(title).toHaveFocus();
    expect(title.closest('.portfolio-modal-header')).not.toBeNull();
    expect(title.closest('.modal__body')).toBeNull();
    expect(screen.getByRole('img', { name: 'close icon' }).closest('.modal__body')).toBeNull();
  });

  it('omits the contribution section when there is only a context paragraph', () => {
    render(<PortfolioModal modalCategory="SaaS" modalProject={{ ...baseProject, description: ['First paragraph.'] }} setGetModal={vi.fn()} />);
    expect(screen.queryByRole('heading', { name: 'My contribution' })).not.toBeInTheDocument();
  });

  it('places icon navigation in the header with accessible destinations', () => {
    render(<PortfolioModal modalProject={baseProject} setGetModal={vi.fn()}
      previousProject={{ slug: 'previous', project: { product: 'Previous example' } }}
      nextProject={{ slug: 'next', project: { product: 'Next example' } }} />);
    const previous = screen.getByRole('link', { name: 'Previous project Previous example' });
    const next = screen.getByRole('link', { name: 'Next project Next example' });
    expect(previous.closest('.portfolio-modal-header')).not.toBeNull();
    expect(next.closest('.portfolio-modal-header')).not.toBeNull();
    expect(previous).toHaveAttribute('href', '/work/previous');
    expect(next).toHaveAttribute('href', '/work/next');
    expect(document.querySelector('.modal__body footer')).toBeNull();
  });

  it('closes with one Escape when a project arrow has focus', async () => {
    const user = userEvent.setup();
    const setGetModal = vi.fn();
    render(<PortfolioModal modalProject={baseProject} setGetModal={setGetModal}
      nextProject={{ slug: 'next', project: { product: 'Next example' } }} />);
    await user.tab();
    expect(screen.getByRole('link', { name: 'Next project Next example' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(setGetModal).toHaveBeenCalledWith(false);
  });

  it('renders preview links in the header without dot separators', () => {
    render(
      <PortfolioModal
        modalCategory="SaaS"
        modalProject={{
          ...baseProject,
          preview: [
            { url: 'https://apps.apple.com/x', platform: 'App Store' },
            { url: 'https://play.google.com/x', platform: 'Google Play' },
          ],
        }}
        setGetModal={vi.fn()}
      />
    );

    const preview = screen.getByRole('navigation', { name: 'Preview' });
    expect(preview.closest('.portfolio-modal-header')).not.toBeNull();
    expect(preview.closest('.modal__details')).toBeNull();
    expect(screen.getByText('App Store').closest('a')).toHaveAttribute('href', 'https://apps.apple.com/x');
    expect(screen.getByText('Google Play').closest('a')).toHaveAttribute('href', 'https://play.google.com/x');
    expect(screen.queryByText('·')).not.toBeInTheDocument();
  });

  it('calls setGetModal(false) when the outside overlay is clicked', async () => {
    const user = userEvent.setup();
    const setGetModal = vi.fn();
    render(<PortfolioModal modalCategory="SaaS" modalProject={baseProject} setGetModal={setGetModal} />);

    await user.click(screen.getByRole('button', { name: 'Close modal' }));
    expect(setGetModal).toHaveBeenCalledWith(false);
  });

  it('calls setGetModal(false) when the close button is clicked', async () => {
    const user = userEvent.setup();
    const setGetModal = vi.fn();
    render(<PortfolioModal modalCategory="SaaS" modalProject={baseProject} setGetModal={setGetModal} />);

    await user.click(screen.getByRole('img', { name: 'close icon' }).closest('button'));
    expect(setGetModal).toHaveBeenCalledWith(false);
  });

  it('calls setGetModal(false) on Escape key', () => {
    const setGetModal = vi.fn();
    render(<PortfolioModal modalCategory="SaaS" modalProject={baseProject} setGetModal={setGetModal} />);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(setGetModal).toHaveBeenCalledWith(false);
  });

  it('renders into document.body via a portal', () => {
    render(<PortfolioModal modalCategory="SaaS" modalProject={baseProject} setGetModal={vi.fn()} />);
    expect(document.body.querySelector('.modal_portfolio')).not.toBeNull();
  });

  it('omits the media slider when media is empty, without crashing', () => {
    render(
      <PortfolioModal
        modalCategory="SaaS"
        modalProject={{ ...baseProject, media: [] }}
        setGetModal={vi.fn()}
      />
    );
    expect(document.querySelector('.modal__img')).toBeNull();
  });

  it('omits the media slider when media is undefined, without crashing', () => {
    const { media, ...projectWithoutMedia } = baseProject;
    render(
      <PortfolioModal
        modalCategory="SaaS"
        modalProject={projectWithoutMedia}
        setGetModal={vi.fn()}
      />
    );
    expect(document.querySelector('.modal__img')).toBeNull();
  });

  it('groups the narrative after the media and supporting details in reading order', () => {
    render(<PortfolioModal modalCategory="SaaS" modalProject={baseProject} setGetModal={vi.fn()} />);
    const context = screen.getByText('First paragraph.');
    const media = document.querySelector('.portfolio-gallery');
    const contribution = screen.getByText('Second paragraph.');
    const details = document.querySelector('.modal__details');
    expect(media.compareDocumentPosition(details) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(details.compareDocumentPosition(context) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(context.compareDocumentPosition(contribution) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(context.closest('.portfolio-story')).toBe(contribution.closest('.portfolio-story'));
    expect(screen.getByText('1 / 1')).toBeInTheDocument();
  });

  it('closes expanded media before the project and returns focus to the shared expand button', async () => {
    const user = userEvent.setup();
    const closeProject = vi.fn();
    render(<PortfolioModal modalCategory="SaaS" modalProject={baseProject} setGetModal={closeProject} />);
    const enlarge = screen.getByRole('button', { name: 'Enlarge image' });
    await user.click(enlarge);
    expect(screen.getByRole('button', { name: 'Close media' })).toHaveFocus();
    expect(document.querySelector('.modal_portfolio--image-expanded img')).toHaveAttribute('src', '/media/1.webp');

    await user.keyboard('{Escape}');
    expect(document.querySelector('.modal_portfolio--image-expanded')).toBeNull();
    expect(screen.getByRole('button', { name: 'Expand media' })).toHaveFocus();
    expect(closeProject).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    expect(closeProject).toHaveBeenCalledWith(false);
  });

  it('autoplays the first video on open with muted inline playback and native controls', () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play');
    render(<PortfolioModal modalCategory="SaaS" modalProject={{ ...baseProject, media: [{ type: 'video', url: '/demo.mp4' }] }} setGetModal={vi.fn()} />);
    const video = document.querySelector('video');
    fireEvent.volumeChange(video); // Browsers emit this when the initial muted prop is applied.
    Object.defineProperty(video, 'readyState', { configurable: true, value: 1 });
    fireEvent.loadedMetadata(video);
    expect(video).toHaveAttribute('controls');
    expect(video).toHaveAttribute('playsinline');
    expect(video.muted).toBe(true);
    expect(play).toHaveBeenCalled();
    play.mockRestore();
  });

  it('lets Escape exit native fullscreen before closing the project', () => {
    const closeProject = vi.fn();
    render(<PortfolioModal modalCategory="SaaS" modalProject={baseProject} setGetModal={closeProject} />);
    const descriptor = Object.getOwnPropertyDescriptor(document, 'fullscreenElement');
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: document.querySelector('.modal__img') });
    try {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(closeProject).not.toHaveBeenCalled();
    } finally {
      if (descriptor) Object.defineProperty(document, 'fullscreenElement', descriptor);
      else delete document.fullscreenElement;
    }
  });

  it('handles Escape before native video controls can stop propagation', () => {
    const closeProject = vi.fn();
    render(<PortfolioModal modalProject={{ ...baseProject, media: [{ url: '/video.mp4', type: 'video' }] }} setGetModal={closeProject} />);
    const video = document.querySelector('video');
    video.addEventListener('keydown', (event) => event.stopPropagation());
    video.focus();
    fireEvent.keyDown(video, { key: 'Escape' });
    expect(closeProject).toHaveBeenCalledExactlyOnceWith(false);
  });
});
