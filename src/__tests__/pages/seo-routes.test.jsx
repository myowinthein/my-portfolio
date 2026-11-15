import { beforeAll, describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime';
import { getStaticPaths, getStaticProps } from '../../pages/[section]';
import { getStaticPaths as projectPaths, getStaticProps as projectProps } from '../../pages/work/[project]';
import HomeDark from '../../pages/home-dark';
import { sections } from '../../config/sections';
import { projectEntries } from '../../components/portfolio/projectEntries';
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
  });

  it('renders project details from every category in the initial HTML and generates every project URL', () => {
    expect(projectPaths().paths).toHaveLength(projectEntries.length);
    expect(projectProps({ params: { project: 'unknown' } })).toEqual({ notFound: true });
    const entry = projectEntries.at(-1);
    const output = html(projectProps({ params: { project: entry.slug } }).props, `/work/${entry.slug}`);
    expect(output).toContain('role="dialog"');
    expect(output).toContain(entry.project.product);
    expect(output).toContain(entry.project.description[0]);
    expect(output).toContain(entry.project.description[1]);
  });
});
