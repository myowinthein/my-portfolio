import { beforeAll, describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime';
import { NextRequest } from 'next/server';
import { getStaticPaths, getStaticProps } from '../../pages/[section]';
import { getStaticPaths as projectPaths, getStaticProps as projectProps } from '../../pages/work/[project]';
import HomeDark from '../../pages/home-dark';
import { sections } from '../../config/sections';
import { projectEntries } from '../../components/portfolio/projectEntries';
import { middleware } from '../../middleware';
import * as sectionComponents from '../../components/sections';

beforeAll(() => Promise.all(Object.values(sectionComponents).map(Component => Component.render.preload())));

vi.mock('../../hooks/useData', () => ({ default: () => ({ blogsData: [], isLoading: true, singleData: {}, isOpen: false }) }));
// jsdom makes react-modal think it is in a browser, even during renderToString.
vi.mock('react-modal', () => ({ default: Object.assign(({ isOpen, children }) => isOpen ? children : null, { setAppElement: vi.fn() }) }));

function html(props, path) {
  return renderToString(<RouterContext.Provider value={{ pathname: path, asPath: path, query: {}, isReady: false, prefetch: vi.fn() }}>
    <HomeDark {...props} />
  </RouterContext.Provider>);
}

describe('indexable portfolio routes', () => {
  it('generates all section routes and returns 404 for unknown sections', () => {
    expect(getStaticPaths().paths.map(path => path.params.section)).toEqual(['work', 'profile', 'writing', 'contact']);
    expect(getStaticPaths().fallback).toBe(false);
    expect(getStaticProps({ params: { section: 'unknown' } })).toEqual({ notFound: true });
  });

  it.each([
    ['work', 'StudyMe Portal'], ['profile', 'personal info'], ['writing', 'My '], ['contact', 'YOUR NAME'],
  ])('renders %s content and real navigation links before hydration', (section, content) => {
    const output = html(getStaticProps({ params: { section } }).props, `/${section}`);
    expect(output).toContain(content);
    sections.forEach(item => expect(output).toContain(`href="${item.path}"`));
    expect(output).toContain('aria-current="page"');
    if (section === 'work') projectEntries.forEach(entry => expect(output).toContain(`href="/work/${entry.slug}"`));
    if (section === 'writing') {
      const doc = new DOMParser().parseFromString(output, 'text/html');
      const links = doc.querySelectorAll('.writing-selected a[href]');
      expect([...links].map(link => link.href)).toContain('https://myowinthein.medium.com/why-i-migrate-back-to-macos-from-linux-a1d318b03167');
    }
  });

  it('renders project details from every category in the initial HTML and generates every project URL', () => {
    expect(projectPaths().paths).toHaveLength(projectEntries.length);
    expect(projectProps({ params: { project: 'unknown' } })).toEqual({ notFound: true });
    const entry = projectEntries.at(-1);
    const { props } = projectProps({ params: { project: entry.slug } });
    const output = html(props, `/work/${entry.slug}`);
    const doc = new DOMParser().parseFromString(output, 'text/html');
    expect([...doc.querySelectorAll('h1')].map(heading => heading.textContent)).toEqual([entry.project.product]);
    expect(doc.querySelector('[role="dialog"] h1')?.textContent).toBe(entry.project.product);
    expect(doc.querySelector('[role="dialog"] #portfolio-overview-title')?.tagName).toBe('H2');
    expect(props.projectMeta.description.length).toBeLessThan(entry.project.description[0].length);
    expect(props.projectMeta.imageAlt).toBe(entry.project.bannerAlt);
    expect(output).toContain('role="dialog"');
    expect(output).toContain(entry.project.product);
    expect(output).toContain(entry.project.description[0]);
    expect(output).toContain(entry.project.description[1]);
  });

  it.each(['/', '/work', '/home-dark'])('permanently redirects legacy project links on %s to the clean project URL', (path) => {
    const request = new NextRequest(`https://portfolio.example${path}?project=studyme-portal&utm_source=old-link`);
    const response = middleware(request);
    expect(response.status).toBe(308);
    expect(response.headers.get('location')).toBe('https://portfolio.example/work/studyme-portal?utm_source=old-link');
  });
});
