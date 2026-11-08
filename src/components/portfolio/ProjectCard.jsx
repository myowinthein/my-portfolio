import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/router';

export default function ProjectCard({ entry, onOpen, priority = false }) {
  const router = useRouter();
  const { project, slug } = entry;

  return (
    <Link
      href={{ pathname: router.pathname, query: { ...router.query, project: slug } }}
      shallow
      scroll={false}
      prefetch={false}
      className="project-item"
      data-aos="fade-right"
      aria-label={project.product}
      data-project-slug={slug}
      onClick={onOpen}
    >
      <div className="tab-content">
        <Image
          src={project.banner}
          alt={project.product}
          sizes="(max-width: 575px) 100vw, (max-width: 992px) 50vw, 33vw"
          priority={priority}
        />
        <h3><span className="content-title">View Case Study</span></h3>
      </div>
      <div className="project-meta">
        <p className="project-meta__product poppins-font">{project.product}</p>
        <p className="project-meta__role open-sans-font">{project.role}</p>
        <p className="project-meta__company open-sans-font">{project.company}</p>
      </div>
    </Link>
  );
}
