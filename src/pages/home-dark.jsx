import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/router";
import Link from "next/link";
import Hero from "../components/hero/Hero";
import Wrapper from "../layout/wrapper";
import SEO from "../components/Seo";
import { projectSlugs } from "../components/portfolio/projectSlugs";
import { AboutMain, Portfolio, Contact, Blog } from "../components/sections";
import Address from "../components/Address";
import Social from "../components/Social";
import SwitchDark from "../components/switch/SwitchDark";
import { menuLabels, seoName } from "../config";
import { sections } from "../config/sections";

const Nyo = dynamic(() => import("../components/nyo/Nyo"), { ssr: false });

const TabTitle = ({ backgroundLabel, children, decorative = false }) => {
  const Title = decorative ? 'div' : 'h1';
  return (
    <div className="title-section text-center page-entrance" aria-hidden={decorative || undefined}>
      <span className="title-bg" aria-hidden="true">{backgroundLabel}</span>
      <Title className="section-heading">{children}</Title>
    </div>
  );
};

const HomeDark = ({ initialSection = "home", initialProject = null, projectMeta = null }) => {
  const router = useRouter();
  const [activeSection, setActiveSection] = useState(() => initialSection);
  const [isKeyboardNavigation, setIsKeyboardNavigation] = useState(true);
  useEffect(() => {
    const handleKeyboardNavigation = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (["Tab", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "Enter", " "].includes(event.key)) {
        setIsKeyboardNavigation(true);
      }
    };
    window.addEventListener("keydown", handleKeyboardNavigation);
    return () => window.removeEventListener("keydown", handleKeyboardNavigation);
  }, []);
  useEffect(() => {
    if (!router.isReady) return;
    const pathSection = router.asPath?.split(/[?#]/)[0].split('/')[1] || 'home';
    const nextSection = sections.some(section => section.slug === pathSection) ? pathSection : 'home';
    const project = initialProject || router.query.project;
    setActiveSection(Object.values(projectSlugs).includes(project) ? 'work' : nextSection);
  }, [initialSection, initialProject, router.isReady, router.asPath, router.query.project]);
  const nyoScene = sections.findIndex(section => section.slug === activeSection);
  const selectedSection = sections[nyoScene] || sections[0];
  const handleNavigation = (event, slug) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button > 0) return;
    if (slug !== activeSection) {
      setActiveSection(slug);
      window.scrollTo(0, 0);
    }
  };
  const handleNavigationKey = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const offset = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (offset === undefined && !['Home', 'End'].includes(event.key)) return;
    const links = [...event.currentTarget.querySelectorAll('a')];
    const current = links.indexOf(event.target);
    if (current < 0) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? links.length - 1 : (current + offset + links.length) % links.length;
    links[next].focus();
  };
  return (
    <Wrapper>
      <SEO
        pageTitle={projectMeta ? `${projectMeta.product} | ${seoName}` : selectedSection.title}
        description={projectMeta ? projectMeta.description : selectedSection.description}
        canonicalPath={projectMeta ? `/work/${initialProject}` : selectedSection.path}
        image={projectMeta ? projectMeta.image : undefined}
        imageAlt={projectMeta ? projectMeta.imageAlt : undefined}
        profile={selectedSection.slug === 'home' || selectedSection.slug === 'profile'}
      />

      <div className="yellow">
        <SwitchDark />
        {/* End Switcher */}
        <div>
          <nav className="header" aria-label="Main" data-keyboard-navigation={isKeyboardNavigation}>
            <ul
              className="icon-menu revealator-slideup revealator-once revealator-delay1"
              onPointerDownCapture={() => setIsKeyboardNavigation(false)}
              onKeyDown={handleNavigationKey}
            >
              {sections.map((item) => (
                <li className={`icon-box${item.slug === activeSection ? ' react-tabs__tab--selected' : ''}`} key={item.slug}>
                  <Link href={item.path} prefetch={false} aria-label={item.label}
                    aria-current={item.slug === activeSection ? 'page' : undefined}
                    onClick={(event) => handleNavigation(event, item.slug)}>
                    <i className={`fa ${item.icon}`} aria-hidden="true"></i>
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {/* End Menu Content */}

          <div className="tab-panel_list">
            {/* Hero Content Starts */}
            {activeSection === 'home' && <div className="home  react-tabs__tab-panel--selected" role="main">
              <div
                className="container-fluid main-container container-home p-0 g-0"
              >
                <div className="color-block d-none d-lg-block"></div>
                <Hero />
              </div>
            </div>}
            {/* Hero Content Ends */}

            {/* Portfolio Content Starts */}
            {activeSection === 'work' && <div className="portfolio professional react-tabs__tab-panel--selected" role="main">
              <TabTitle backgroundLabel={menuLabels.work} decorative={Boolean(initialProject)}>
                selected <span>projects</span>
              </TabTitle>
              <Portfolio initialProject={initialProject} />
            </div>}
            {/* Portfolio Content Ends */}

            {/* About Content Starts */}
            {activeSection === 'profile' && <div className="about react-tabs__tab-panel--selected" role="main">
              <TabTitle backgroundLabel={menuLabels.profile}>
                About <span>Me</span>
              </TabTitle>
              <AboutMain />
            </div>}
            {/* About Content Ends */}

            {/* Blog Content Starts */}
            {activeSection === 'writing' && <div className="blog react-tabs__tab-panel--selected" role="main">
              <TabTitle backgroundLabel={menuLabels.writing}>
                My <span>Articles</span>
              </TabTitle>
              <div className="container page-entrance">
                {/*  Articles Starts  */}
                <div className="pb-50">
                  <Blog />
                </div>
                {/* Articles Ends */}
              </div>
            </div>}
            {/* Blog Content Ends */}

            {/* Contact Content Starts */}
            {activeSection === 'contact' && <div className="contact react-tabs__tab-panel--selected" role="main">
              <TabTitle backgroundLabel={menuLabels.contact}>
                get in <span>touch</span>
              </TabTitle>
              <div className="container page-entrance">
                <div className="row">
                  {/*  Left Side Starts */}
                  <div className="col-12 col-lg-4">
                    <h3 className="text-uppercase custom-title mb-0 ft-wt-600 pb-3">
                      Contact details
                    </h3>
                    <p className="open-sans-font mb-4">
                      For job opportunities, project inquiries, or questions about my work, use the form or email me directly.
                    </p>
                    <Address />
                    {/* End Address */}

                    <Social />
                    {/* End Social */}
                  </div>
                  {/* Left Side Ends */}

                  {/*  Contact Form Starts  */}
                  <div className="col-12 col-lg-8">
                    <Contact />
                  </div>
                  {/*  Contact Form Ends */}
                </div>
              </div>
              {/* End .container */}
            </div>}
            {/* Contact Content Ends */}
          </div>
        </div>
      </div>
      <Nyo sceneKey={nyoScene} />
    </Wrapper>
  );
};

export default HomeDark;
