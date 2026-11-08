import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import { Tab, Tabs, TabList, TabPanel } from "react-tabs";
import PortfolioData from "./portfolioData";
import PortfolioModal from "./PortfolioModal";
import ProjectCard from "./ProjectCard";
import { featuredEntries, projectEntries } from "./projectEntries";

const Portfolio = () => {
  const router = useRouter();
  const [categoryIndex, setCategoryIndex] = useState(0);
  const openedFromGrid = useRef(false);
  const modal = router.isReady && projectEntries.find((entry) => entry.slug === router.query.project);

  useEffect(() => {
    if (modal) setCategoryIndex(modal.categoryIndex);
  }, [modal]);

  const handleOpen = () => {
    openedFromGrid.current = true;
  };

  const closeModal = useCallback(() => {
    if (openedFromGrid.current) {
      router.back();
      return;
    }
    const query = { ...router.query };
    delete query.project;
    void router.replace({ pathname: router.pathname, query }, undefined, { shallow: true, scroll: false }).then((navigated) => {
      if (navigated) document.querySelector(`.tab-container [data-project-slug="${modal.slug}"]`)?.focus();
    });
  }, [router, modal]);

  return (
    <>
      <div className="portfolio-main">
        <Tabs selectedIndex={categoryIndex} onSelect={setCategoryIndex}>
          <section className="portfolio-featured container" aria-labelledby="featured-projects-title">
            <h2 id="featured-projects-title">Featured projects</h2>
            <div className="portfolio-featured-grid">
              {featuredEntries.map((entry) => (
                <ProjectCard key={entry.slug} entry={entry} onOpen={handleOpen} priority />
              ))}
            </div>
          </section>
          <div className="portfolio-category-picker">
            <select
              aria-label="Category"
              value={categoryIndex}
              onChange={(event) => setCategoryIndex(Number(event.target.value))}
            >
              {PortfolioData.map((portfolio, index) => (
                <option key={portfolio.title} value={index}>{portfolio.title}</option>
              ))}
            </select>
            <i className="fa fa-chevron-down" aria-hidden="true"></i>
          </div>
          <TabList className="portfolio-tab-list" data-aos="fade-up">
            {PortfolioData.map((portfolio) => (
              <Tab key={portfolio.title} data-nyo-platform="">{portfolio.title}</Tab>
            ))}
          </TabList>

          <div className="container">
            {PortfolioData.map((portfolio) => (
              <TabPanel key={portfolio.title}>
                <div className="tab-container-wrapper">

                  {/* Category one-liner */}
                  {portfolio.description && (
                    <p className="portfolio-category-desc" data-aos="fade-up">
                      {portfolio.description}
                    </p>
                  )}

                  <div className="tab-container">
                    {projectEntries.filter((entry) => entry.category === portfolio.title).map((entry) => (
                      <ProjectCard key={entry.slug} entry={entry} onOpen={handleOpen} />
                    ))}
                  </div>

                </div>
              </TabPanel>
            ))}
          </div>
        </Tabs>
      </div>
      {modal && <PortfolioModal key={modal.project.product} modalCategory={modal.category} modalProject={modal.project} setGetModal={closeModal} />}
    </>
  );
};

export default Portfolio;
