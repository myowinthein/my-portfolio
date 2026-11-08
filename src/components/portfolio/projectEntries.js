import PortfolioData from './portfolioData';

export const projectEntries = PortfolioData.flatMap((category, categoryIndex) =>
  category.projects.map((project) => ({
    category: category.title,
    categoryIndex,
    project,
    slug: project.slug,
  })),
);
