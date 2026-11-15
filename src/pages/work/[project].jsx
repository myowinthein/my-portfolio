import HomeDark from '../home-dark';
import { projectEntries } from '../../components/portfolio/projectEntries';

export default HomeDark;

export function getStaticPaths() {
  return { paths: projectEntries.map(entry => ({ params: { project: entry.slug } })), fallback: false };
}

export function getStaticProps({ params }) {
  const entry = projectEntries.find(entry => entry.slug === params.project);
  if (!entry) return { notFound: true };
  return { props: { initialSection: 'work', initialProject: params.project, projectMeta: {
    product: entry.project.product, description: entry.project.description[0],
    image: typeof entry.project.banner === 'string' ? entry.project.banner : entry.project.banner.src,
  } } };
}
