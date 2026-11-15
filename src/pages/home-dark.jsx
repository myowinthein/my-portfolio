import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/router";
import Link from "next/link";
import Hero from "../components/hero/Hero";
import AboutMain from "../components/about";
import Wrapper from "../layout/wrapper";
import SEO from "../components/Seo";
import Portfolio from "../components/portfolio/Portfolio";
import { projectEntries } from "../components/portfolio/projectEntries";
import Address from "../components/Address";
import Social from "../components/Social";
import Contact from "../components/Contact";
import Blog from "../components/blog/Blog";
import SwitchDark from "../components/switch/SwitchDark";
import { seoName, menuLabels } from "../config";
import { sections } from "../config/sections";

const Nyo = dynamic(() => import("../components/nyo/Nyo"), { ssr: false });

const TabTitle = ({ bg, children }) => (
  <div className="title-section text-center" data-aos="fade-up" data-aos-duration="1200">
    <h1>{children}</h1>
    <span className="title-bg" aria-hidden="true">{bg}</span>
  </div>
);

const HomeDark = ({ initialSection = "home", initialProject = null }) => {
  const router = useRouter();
  const [nyoScene, setNyoScene] = useState(() => sections.findIndex(section => section.slug === initialSection));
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
    const index = sections.findIndex(section => section.slug === pathSection);
    const project = initialProject || router.query.project;
    setNyoScene(projectEntries.some(entry => entry.slug === project) ? 1 : index >= 0 ? index : 0);
  }, [initialSection, initialProject, router.isReady, router.asPath, router.query.project]);
  const selectedSection = sections[nyoScene] || sections[0];
  const selectedProject = projectEntries.find(entry => entry.slug === initialProject);
  const handleNavigation = (event, index) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button > 0) return;
    if (index !== nyoScene) {
      setNyoScene(index);
      window.scrollTo(0, 0);
    }
  };
  const handleNavigationKey = (event) => {
    const offset = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (offset === undefined && !['Home', 'End'].includes(event.key)) return;
    const links = [...event.currentTarget.querySelectorAll('a')];
    const current = links.indexOf(event.target);
    if (current < 0) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? links.length - 1 : (current + offset + links.length) % links.length;
    links[next].focus();
    links[next].click();
  };
  return (
    <Wrapper>
      <SEO
        pageTitle={selectedProject ? `${selectedProject.project.product} | ${seoName}` : selectedSection.title}
        description={selectedProject ? selectedProject.project.description[0] : selectedSection.description}
        canonicalPath={selectedProject ? `/work/${selectedProject.slug}` : selectedSection.path}
        image={selectedProject ? selectedProject.project.banner.src : undefined}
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
              {sections.map((item, index) => (
                <li className={`icon-box${index === nyoScene ? ' react-tabs__tab--selected' : ''}`} key={item.slug}>
                  <Link href={item.path} prefetch={false} aria-label={item.label}
                    aria-current={index === nyoScene ? 'page' : undefined}
                    onClick={(event) => handleNavigation(event, index)}>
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
            {nyoScene === 0 && <div className="home  react-tabs__tab-panel--selected" role="main">
              <div
                className="container-fluid main-container container-home p-0 g-0"
                data-aos="fade-up"
                data-aos-duration="1200"
              >
                <div className="color-block d-none d-lg-block"></div>
                <Hero />
              </div>
            </div>}
            {/* Hero Content Ends */}

            {/* Portfolio Content Starts */}
            {nyoScene === 1 && <div className="portfolio professional react-tabs__tab-panel--selected" role="main">
              <TabTitle bg={menuLabels.work}>
                selected <span>projects</span>
              </TabTitle>
              <Portfolio initialProject={initialProject} />
            </div>}
            {/* Portfolio Content Ends */}

            {/* About Content Starts */}
            {nyoScene === 2 && <div className="about react-tabs__tab-panel--selected" role="main">
              <TabTitle bg={menuLabels.profile}>
                About <span>Me</span>
              </TabTitle>
              <AboutMain />
            </div>}
            {/* About Content Ends */}

            {/* Blog Content Starts */}
            {nyoScene === 3 && <div className="blog react-tabs__tab-panel--selected" role="main">
              <TabTitle bg={menuLabels.writing}>
                My <span>Articles</span>
              </TabTitle>
              <div
                className="container"
                data-aos="fade-up"
                data-aos-duration="1200"
              >
                {/*  Articles Starts  */}
                <div className="pb-50">
                  <Blog />
                </div>
                {/* Articles Ends */}
              </div>
            </div>}
            {/* Blog Content Ends */}

            {/* Contact Content Starts */}
            {nyoScene === 4 && <div className="contact react-tabs__tab-panel--selected" role="main">
              <TabTitle bg={menuLabels.contact}>
                get in <span>touch</span>
              </TabTitle>
              <div
                className="container"
                data-aos="fade-up"
                data-aos-duration="1200"
              >
                <div className="row">
                  {/*  Left Side Starts */}
                  <div className="col-12 col-lg-4">
                    <h3 className="text-uppercase custom-title mb-0 ft-wt-600 pb-3">
                      LET&rsquo;S CONNECT
                    </h3>
                    <p className="open-sans-font mb-4">
                      If you&rsquo;d like to discuss an opportunity, a project, or have a question, feel free to reach out. I&rsquo;m always open to thoughtful conversations and new ideas.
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
