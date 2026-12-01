import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import profile from '../src/config/profile.cjs';
import generator from '../scripts/generate-site-content.cjs';

const { createProfile } = profile;
const { renderTemplate, renderArtifacts, generate } = generator;

describe('shared public profile and static content', () => {
  it('propagates identity changes across app values and static artifacts', () => {
    const values = createProfile({
      firstName: 'Alex', lastName: 'River', nickname: 'Lex',
      position: 'Software Engineer', city: 'Example City', country: 'Example Country',
      defaultSiteURL: 'https://example.com', githubAccount: 'alex-river',
      repositoryName: 'portfolio', mediumAccount: 'alex-writes',
      legalContactEmail: 'legal@example.com',
    });
    expect(values.fullName).toBe('Alex River');
    expect(values.seoName).toBe('Alex River (Lex)');
    expect(values.githubURL).toBe('https://github.com/alex-river/');
    expect(values.mediumURL).toBe('https://alex-writes.medium.com/');
    expect(values.mediumFeedURL).toBe('https://medium.com/feed/@alex-writes/');

    const outputs = Object.fromEntries(renderArtifacts(values).map(({ file, content }) => [file, content]));
    expect(outputs['README.md']).toContain('Alex River (Lex), Software Engineer');
    expect(outputs['README.md']).toContain('https://github.com/alex-river/portfolio/issues/new/choose');
    expect(outputs['public/favicon.svg']).toContain('Lex retro pixel avatar favicon');
    expect(outputs['.github/ISSUE_TEMPLATE/01-bug.yml']).toContain('https://example.com, project viewer');
    expect(outputs['public/legal/privacy-policy/index.html']).not.toMatch(/Example City|Example Country/);
    expect(outputs['public/legal/privacy-policy/index.html']).toContain('example.com, is the personal portfolio of Alex River (Lex)');
    for (const file of ['privacy-policy', 'terms', 'cookie-policy']) {
      expect(outputs[`public/legal/${file}/index.html`]).toContain('legal@example.com');
    }
    const terms = outputs['public/legal/terms/index.html'];
    expect(terms).not.toMatch(/laws of Thailand|Example Country/);
    expect(terms).toContain('This does not limit any statutory rights you may have as a consumer');
  });

  it('keeps public and legal email settings independent', () => {
    const values = createProfile({ email: 'contact@example.com' });
    expect(values.legalContactEmail).toBe(profile.legalContactEmail);
    for (const { file, content } of renderArtifacts(values).filter(({ file }) => file.includes('/legal/'))) {
      const document = new DOMParser().parseFromString(content, 'text/html');
      const contactHeading = [...document.querySelectorAll('h2')].find(heading => heading.textContent === 'Contact');
      const contact = contactHeading?.nextElementSibling?.textContent;
      expect(contact, file).toContain(profile.legalContactEmail);
      expect(contact, file).not.toContain(values.email);

      if (file === 'public/legal/cookie-policy/index.html') {
        const inquiry = document.querySelector('a[href^="mailto:"]');
        expect(inquiry?.getAttribute('href')).toBe(`mailto:${values.email}`);
        expect(inquiry?.textContent).toBe(values.email);
      } else {
        expect(content, file).not.toContain(values.email);
      }
    }
  });

  it('preserves code and external link treatment when rendering the Cookie Policy', () => {
    const output = renderArtifacts().find(({ file }) => file === 'public/legal/cookie-policy/index.html');
    const document = new DOMParser().parseFromString(output.content, 'text/html');
    expect(document.querySelector('main code')?.textContent).toBe('_GRECAPTCHA');

    const provider = document.querySelector('main a[href^="https://"]');
    expect(provider?.getAttribute('rel')).toBe('noopener noreferrer nofollow');
    expect(provider?.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    for (const href of ['/legal/privacy-policy', `mailto:${profile.email}`]) {
      const link = document.querySelector(`main a[href="${href}"]`);
      expect(link).not.toBeNull();
      expect(link?.hasAttribute('rel')).toBe(false);
      expect(link?.querySelector('svg')).toBeNull();
    }
  });

  it('places the portfolio return link directly above each legal title', () => {
    for (const { content } of renderArtifacts().filter(({ file }) => file.startsWith('public/legal/'))) {
      const document = new DOMParser().parseFromString(content, 'text/html');
      const title = document.querySelector('main h1');
      expect(title?.previousElementSibling?.matches('a[href="/"]')).toBe(true);
      expect(title?.previousElementSibling?.textContent).toContain('Back to portfolio');
    }
  });

  it.each(['privacy-policy', 'cookie-policy', 'terms'])('links both contents menus to the rendered sections in %s', slug => {
    const output = renderArtifacts().find(({ file }) => file === `public/legal/${slug}/index.html`);
    const document = new DOMParser().parseFromString(output.content, 'text/html');
    const headings = [...document.querySelectorAll('main h2')];
    expect(headings.length).toBeGreaterThan(1);
    expect(new Set(headings.map(heading => heading.id)).size).toBe(headings.length);
    for (const selector of ['.legal-contents nav', '.legal-mobile-contents nav']) {
      const links = [...document.querySelectorAll(`${selector} a`)];
      expect(links.map(link => document.getElementById(link.hash.slice(1)))).toEqual(headings);
      expect(links.map(link => link.textContent)).toEqual(headings.map(heading => heading.textContent));
    }
  });

  it('escapes profile text for HTML and SVG without enabling markup', () => {
    expect(renderTemplate('<title>{{nickname}}</title>', { nickname: '<Lex & "River">' }, 'html'))
      .toBe('<title>&lt;Lex &amp; &quot;River&quot;&gt;</title>');
  });

  it('escapes Markdown names while preserving link destinations', () => {
    expect(renderTemplate('{{fullName}} [Site]({{defaultSiteURL}})', {
      fullName: 'Alex *River*', defaultSiteURL: 'https://example.com',
    }, 'markdown')).toBe('Alex \\*River\\* [Site](https://example.com)');
  });

  it('rejects missing values instead of publishing unresolved placeholders', () => {
    expect(() => renderTemplate('{{missing}}', profile, 'html')).toThrow('Unknown or non-text template value');
  });

  it('keeps every generated artifact in sync and supports a read-only check', () => {
    for (const { file, content } of renderArtifacts()) {
      expect(readFileSync(resolve(file), 'utf8'), file).toBe(content);
    }
    expect(() => generate({ check: true })).not.toThrow();
  });
});
