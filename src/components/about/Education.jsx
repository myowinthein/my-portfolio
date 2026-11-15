import React from "react";
import ExternalTextLink from "../ExternalTextLink";

const educationContent = [
  {
    type: "degree",
    year: "Jul 2023 – Jul 2024",
    degree: "BSc (Hons) Computing, First Class Honours",
    institute: "University of Greenwich",
    location: "London, UK",
    details: "",
    link: "",
  },
  {
    type: "certification",
    year: "Jul 2021",
    degree: "Certified Laravel Developer",
    institute: "Laravel",
    details: "",
    link: "https://verifier.certificationforlaravel.org/bbc220bc-7159-4ff9-baf7-6289f3dcf4d3",
  },
  {
    type: "diploma",
    year: "Sep 2012 – Oct 2013",
    degree: "Level 5 Diploma in Computing",
    institute: "NCC Education",
    location: "Manchester, UK",
    details: "",
    link: "",
  },
  {
    type: "degree",
    year: "Dec 2007 – Nov 2011",
    degree: "Bachelor of Technology in Electrical Power Engineering",
    institute: "Thanlyin Technological University",
    location: "Yangon, Myanmar",
    details: "",
    link: "",
  },
];

const typeConfig = {
  degree: { icon: "fa-graduation-cap", label: "Degree" },
  diploma: { icon: "fa-graduation-cap", label: "Diploma" },
  certification: { icon: "fa-certificate", label: "Certification" },
};

const Education = () => {
  return (
    <ol className="edu-timeline">
      {educationContent.map((val, index) => (
        <li key={val.degree} className={`edu-row edu-row--${val.type}`}>
          <span className="edu-row__type open-sans-font">
            <i className={`fa ${typeConfig[val.type].icon}`} aria-hidden="true"></i>
            {typeConfig[val.type].label}
          </span>
          <h4 className="poppins-font edu-row__degree">{val.degree}</h4>
          <p className="open-sans-font edu-row__meta">
            {val.institute}
            {val.location && (
              <>
                {", "}
                <span className="edu-row__location">
                  {val.location}
                </span>
              </>
            )}
          </p>
          <small className="edu-row__year open-sans-font">
            <i className="fa fa-calendar" aria-hidden="true"></i>
            <span>{val.year}</span>
            {/* Temporary visual preview; the education dates remain unchanged. */}
            {index === 0 && <span className="profile-current-demo">Current</span>}
          </small>
          {val.details && (
            <p className="open-sans-font edu-row__detail">{val.details}</p>
          )}
          {val.link && (
            <ExternalTextLink
              className="cert-verify-link open-sans-font"
              href={val.link}
              rel="noopener noreferrer nofollow"
            >
              Verify Certificate
            </ExternalTextLink>
          )}
        </li>
      ))}
    </ol>
  );
};

export default Education;
