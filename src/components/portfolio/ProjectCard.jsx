import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/router';

export default function ProjectCard({ entry, onOpen }) {
  const router = useRouter();
  const { project, slug } = entry;

  return (
    <Link
      href={{ pathname: router.pathname, query: { ...router.query, project: slug } }}
      shallow
      scroll={false}
      prefetch={false}
      className="project-item"
      data-aos="fade-up"
      data-aos-duration="400"
      aria-label={project.product}
      aria-haspopup="dialog"
      data-project-slug={slug}
      onClick={onOpen}
    >
      <div className="tab-content">
        <Image
          src={project.banner}
          alt={project.product}
          style={{ objectFit: project.bannerFit }}
          sizes="(max-width: 575px) 100vw, (max-width: 992px) 50vw, 33vw"
        />
        <span className="project-card-cue open-sans-font" aria-hidden="true">
          View Case Study<i className="fa fa-arrow-right" aria-hidden="true"></i>
        </span>
      </div>
      <div className="project-meta">
        <h2 className="project-meta__product poppins-font">{project.product}</h2>
        <p className="project-meta__role open-sans-font">{project.role}</p>
        <p className="project-meta__company open-sans-font">{project.company}</p>
      </div>
    </Link>
  );
}
