import HomeDark from '../home-dark';
import { projectEntries } from '../../components/portfolio/projectEntries';

export default HomeDark;

export function getStaticPaths() {
  return { paths: projectEntries.map(entry => ({ params: { project: entry.slug } })), fallback: false };
}

export function getStaticProps({ params }) {
  const entry = projectEntries.find(entry => entry.slug === params.project);
  if (!entry) return { notFound: true };
  const { product, seoDescription, banner, bannerAlt } = entry.project;
  return { props: { initialSection: 'work', initialProject: params.project, projectMeta: {
    product, description: seoDescription,
    image: typeof banner === 'string' ? banner : banner.src,
    imageAlt: bannerAlt,
  } } };
}
