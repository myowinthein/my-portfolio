import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import { Tab, Tabs, TabList, TabPanel } from "react-tabs";
import PortfolioData from "./portfolioData";
import PortfolioModal from "./PortfolioModal";
import ProjectCard from "./ProjectCard";
import { projectEntries } from "./projectEntries";

const Portfolio = ({ initialProject = null }) => {
  const router = useRouter();
  const initialEntry = projectEntries.find(entry => entry.slug === initialProject);
  const [categoryIndex, setCategoryIndex] = useState(initialEntry?.categoryIndex || 0);
  const openedFromGrid = useRef(false);
  const modal = initialEntry || (router.isReady && projectEntries.find((entry) => entry.slug === router.query.project));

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
    if (initialProject) {
      void router.replace('/work', undefined, { scroll: false }).then((navigated) => {
        if (navigated) document.querySelector(`.tab-container [data-project-slug="${modal.slug}"]`)?.focus({ preventScroll: true });
      });
      return;
    }
    const query = { ...router.query };
    delete query.project;
    void router.replace({ pathname: router.pathname, query }, undefined, { shallow: true, scroll: false }).then((navigated) => {
      if (navigated) document.querySelector(`.tab-container [data-project-slug="${modal.slug}"]`)?.focus();
    });
  }, [router, modal, initialProject]);

  return (
    <>
      <div className="portfolio-main">
        <Tabs selectedIndex={categoryIndex} onSelect={setCategoryIndex}>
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
          <TabList className="portfolio-tab-list" aria-label="Category" data-aos="fade-up">
            {PortfolioData.map((portfolio) => (
              <Tab key={portfolio.title} data-nyo-platform="">{portfolio.title}</Tab>
            ))}
          </TabList>

          <div className="container">
            {PortfolioData.map((portfolio, index) => (
              <TabPanel key={portfolio.title} forceRender hidden={index !== categoryIndex}>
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
      {modal && <PortfolioModal key={modal.project.product} modalProject={modal.project} setGetModal={closeModal} inline={Boolean(initialProject)} />}
    </>
  );
};

export default Portfolio;
