import HomeDark from '../home-dark';
import { projectEntries } from '../../components/portfolio/projectEntries';

export default HomeDark;

export function getStaticPaths() {
  return { paths: projectEntries.map(entry => ({ params: { project: entry.slug } })), fallback: false };
}

export function getStaticProps({ params }) {
  if (!projectEntries.some(entry => entry.slug === params.project)) return { notFound: true };
  return { props: { initialSection: 'work', initialProject: params.project } };
}
