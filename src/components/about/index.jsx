import React from "react";
import Achievements from "./Achievements";
import Education from "./Education";
import Experience from "./Experience";
import PersonalInfo from "./PersonalInfo";
import Skills from "./Skills";
import skillSets from "./skillsData";
import { resumeURL } from "../../config";

const About = () => {
  const jumpToSection = (id) => {
    const heading = document.getElementById(id);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
  };

  return (
    <section className="main-content" data-aos="fade-up">
      <div className="container">
        <nav className="profile-jump-links open-sans-font" aria-label="Profile">
          <button type="button" onClick={() => jumpToSection("profile-experience")}>
            Experience
          </button>
          <button type="button" onClick={() => jumpToSection("profile-skills")}>
            Technical Skills
          </button>
          <button type="button" onClick={() => jumpToSection("profile-education")}>
            Education &amp; Certifications
          </button>
        </nav>
        <div className="row align-items-center gy-4">
          {/* Personal Info Starts */}
          <div className="col-lg-6 col-12">
            <div className="row">
              <div className="col-12">
                <h3 className="text-uppercase custom-title mb-0 ft-wt-600">
                  personal info
                </h3>
              </div>
              {/* End .col */}

              <div className="col-12">
                <PersonalInfo />
              </div>
              {/* End personal info */}

              <div className="col-12 mt-1">
                <a className="button" href={resumeURL} target="_blank" rel="noreferrer">
                  <span className="button-text">View Resume</span>
                  <span className="button-icon fa fa-arrow-up-right-from-square" aria-hidden="true"></span>
                </a>
              </div>
              {/* End download button */}
            </div>
          </div>
          {/*  Personal Info Ends */}

          {/*  Boxes Starts */}
          <div className="col-lg-6 col-12">
            <Achievements />
          </div>
          {/* Achievements Ends */}
        </div>
        {/* End .row */}

        <hr className="separator" />

        {/* Experience Starts */}
        <div className="row">
          <div className="col-12">
            <h3 id="profile-experience" tabIndex={-1} className="text-uppercase text-center custom-title profile-section-title ft-wt-600">
              Experience
            </h3>
          </div>
          <div className="col-12">
            <div className="resume-box experience-timeline">
              <Experience />
            </div>
          </div>
        </div>
        {/* Experience Ends */}

        <hr className="separator" />

        {/* Skills Starts */}
        <div className="row">
          <div className="col-12">
            <h3 id="profile-skills" tabIndex={-1} className="text-uppercase text-center custom-title profile-section-title ft-wt-600">
              Technical Skills
            </h3>
          </div>
          <Skills skillSets={skillSets}/>
        </div>
        {/* Skills Ends */}

        <hr className="separator" />

        {/* Education Starts */}
        <div className="row">
          <div className="col-12">
            <h3 id="profile-education" tabIndex={-1} className="text-uppercase text-center custom-title profile-section-title ft-wt-600">
              Education &amp; Certifications
            </h3>
          </div>
          <div className="col-12">
            <div className="edu-list">
              <Education />
            </div>
          </div>
        </div>
        {/* Education Ends */}
      </div>
    </section>
  );
};

export default About;
