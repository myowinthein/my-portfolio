import PortfolioData from './portfolioData';

export const projectEntries = PortfolioData.flatMap((category, categoryIndex) =>
  category.projects.map((project) => ({
    category: category.title,
    categoryIndex,
    project,
    slug: project.slug,
  })),
);

const featuredSlugs = ['studyme-portal', 'wellspring-portal', 'job-buddy'];
export const featuredEntries = featuredSlugs.map((slug) => projectEntries.find((entry) => entry.slug === slug));
