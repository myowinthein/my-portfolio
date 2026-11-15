import HomeDark from './home-dark';
import { sections } from '../config/sections';

export default HomeDark;

export function getStaticPaths() {
  return { paths: sections.filter(section => section.slug !== 'home').map(section => ({ params: { section: section.slug } })), fallback: false };
}

export function getStaticProps({ params }) {
  if (!sections.some(section => section.slug !== 'home' && section.slug === params.section)) return { notFound: true };
  return { props: { initialSection: params.section } };
}
