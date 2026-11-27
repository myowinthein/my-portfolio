import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import Aos from 'aos';
import MyApp from '../../pages/_app';
import useAllBlogData from '../../hooks/AllBlogData';

vi.mock('aos', () => ({ default: { init: vi.fn() } }));
vi.mock('../../styles/fonts', () => ({
  poppins: { style: { fontFamily: "'Poppins', sans-serif" } },
  openSans: { style: { fontFamily: "'Open Sans', sans-serif" } },
}));
vi.mock('../../components/cursor/SiteCursor', () => ({
  default: () => <div data-testid="cursor" />,
}));
vi.mock('@vercel/analytics/react', () => ({ Analytics: () => <div data-testid="analytics" /> }));
vi.mock('../../hooks/AllBlogData', () => ({
  default: vi.fn(() => ({ blogsData: [], isLoading: false, singleData: {}, isOpen: false, setIsOpen: vi.fn(), handleBlogsData: vi.fn() })),
}));

const StubComponent = ({ label }) => <div data-testid="page">{label}</div>;

describe('MyApp', () => {
  it('preserves the font family quotes in the browser-parsed server styles', () => {
    const html = renderToString(<MyApp Component={StubComponent} pageProps={{}} />);
    const document = new DOMParser().parseFromString(html, 'text/html');
    expect(document.querySelector('style').textContent).toContain("--font-poppins: 'Poppins', sans-serif;");
    expect(document.querySelector('style').textContent).toContain("--font-open-sans: 'Open Sans', sans-serif;");
  });

  it('enables the Medium feed only while the Writing route is active', () => {
    const { rerender } = render(<MyApp Component={StubComponent} pageProps={{}} />);
    expect(useAllBlogData).toHaveBeenLastCalledWith({ enabled: false });
    rerender(<MyApp Component={StubComponent} pageProps={{ initialSection: 'writing' }} />);
    expect(useAllBlogData).toHaveBeenLastCalledWith({ enabled: true });
    rerender(<MyApp Component={StubComponent} pageProps={{ initialSection: 'work' }} />);
    expect(useAllBlogData).toHaveBeenLastCalledWith({ enabled: false });
  });

  it('initializes the shared page entrance on mount', () => {
    render(<MyApp Component={StubComponent} pageProps={{ label: 'hi' }} />);
    expect(Aos.init).toHaveBeenCalledWith({ duration: 650, easing: 'ease-out' });
  });

  it('renders the page Component with pageProps', () => {
    render(<MyApp Component={StubComponent} pageProps={{ label: 'hello world' }} />);
    expect(screen.getByTestId('page')).toHaveTextContent('hello world');
  });

  it('renders the animated cursor and analytics', () => {
    render(<MyApp Component={StubComponent} pageProps={{}} />);
    expect(screen.getByTestId('cursor')).toBeInTheDocument();
    expect(screen.getByTestId('analytics')).toBeInTheDocument();
  });
});
