import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import SEO from './Seo';
import { position, metaTitle, metaDescription, siteURL } from '../config';

// next/head only flushes into document.head inside Next's own router/app
// context; under bare RTL rendering it renders nothing. Mock it as a
// passthrough so its children land in the test container instead, where
// SEO's own title/meta computation can actually be inspected.
vi.mock('next/head', () => ({
  default: ({ children }) => <div data-testid="head">{children}</div>,
}));

describe('SEO', () => {
  it('uses consistent page metadata and an absolute canonical and social image URL', () => {
    const { getByTestId } = render(<SEO pageTitle="Work" canonicalPath="/work" description="Selected projects"
      image="/cover.jpg" imageAlt="A laptop displaying a project dashboard" profile={false} />);
    const head = getByTestId('head');
    expect(head.querySelector('link[rel="canonical"]')).toHaveAttribute('href', new URL('/work', siteURL).href);
    for (const selector of ['meta[property="og:title"]', 'meta[name="twitter:title"]']) {
      expect(head.querySelector(selector)).toHaveAttribute('content', `Work | ${position}`);
    }
    expect(head.querySelector('meta[property="og:image"]')).toHaveAttribute('content', new URL('/cover.jpg', siteURL).href);
    for (const selector of ['meta[property="og:image:alt"]', 'meta[name="twitter:image:alt"]']) {
      expect(head.querySelector(selector)).toHaveAttribute('content', 'A laptop displaying a project dashboard');
    }
    const schema = JSON.parse(head.querySelector('script').textContent);
    expect(schema['@type']).toBe('WebPage');
    expect(schema.url).toBe(new URL('/work', siteURL).href);
    expect(schema.mainEntity).toBeUndefined();
  });

  it('marks error pages noindex and omits canonical and profile structured data', () => {
    const { getByTestId } = render(<SEO pageTitle="Page Not Found" noindex />);
    const head = getByTestId('head');
    expect(head.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
    expect(head.querySelector('link[rel="canonical"]')).toBeNull();
    expect(head.querySelector('script')).toBeNull();
  });

  it('describes the person through ProfilePage and safely serializes structured text', () => {
    const description = 'Text </script><script>alert(1)</script>';
    const { getByTestId } = render(<SEO description={description} />);
    const script = getByTestId('head').querySelector('script');
    expect(script.textContent).not.toContain('<');
    const schema = JSON.parse(script.textContent);
    expect(schema['@type']).toBe('ProfilePage');
    expect(schema.mainEntity['@type']).toBe('Person');
    expect(schema.description).toBe(description);
  });

  it('uses the default meta title when no pageTitle is given', () => {
    const { getByTestId } = render(<SEO />);
    expect(getByTestId('head').querySelector('title')).toHaveTextContent(metaTitle);
  });

  it('builds a "{pageTitle} | {position}" title when pageTitle is given', () => {
    const { getByTestId } = render(<SEO pageTitle="Blog" />);
    expect(getByTestId('head').querySelector('title')).toHaveTextContent(`Blog | ${position}`);
  });

  it('sets the meta description', () => {
    const { getByTestId } = render(<SEO />);
    expect(getByTestId('head').querySelector('meta[name="description"]')).toHaveAttribute(
      'content',
      metaDescription
    );
  });
});
