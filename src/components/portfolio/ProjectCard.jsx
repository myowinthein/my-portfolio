import Image from 'next/image';
import Link from 'next/link';

export default function ProjectCard({ entry, onOpen }) {
  const { project, slug } = entry;

  return (
    <Link
      href={`/work/${slug}`}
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
          style={{ objectPosition: project.bannerPosition }}
          sizes="(max-width: 575px) 100vw, (max-width: 992px) 50vw, 33vw"
        />
        <span className="project-card-cue open-sans-font" aria-hidden="true">
          View Case Study
        </span>
      </div>
      <div className="project-meta">
        <h2 className="project-meta__product poppins-font">{project.product}</h2>
        <p className="project-meta__type open-sans-font">{project.productType}</p>
        <p className="project-meta__context open-sans-font">
          <span className="project-meta__role">{project.role}</span>
          {" · "}
          <span className="project-meta__company">{project.company}</span>
        </p>
      </div>
    </Link>
  );
}
