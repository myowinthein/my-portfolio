import React, { useId } from "react";
import useExpandableList from "../../hooks/useExpandableList";

export const experienceContent = [
  {
    companyName: "Independent Software Projects",
    isIndependent: true,
    location: "Bangkok, Thailand",
    companyInfo: `Builds open-source tools for job searches, university Q&A, and AI-assisted software development.`,
    positions: [
      {"position": "Software Engineer", "year": "Jun 2026 – Present"},
    ],
    details: [
      `Shipped Job Buddy, a Chrome extension with 1,300+ installs by Dec 2026, using rules, learned mappings, and Gemini for recoverable autofill with undo that preserves manual edits`,
      `Built Uni Desk, a Next.js RAG demo with PostgreSQL and Upstash Vector retrieval, Redis-backed semantic caching for Gemini, and revision checks that protect live staff handoff`,
      `Designed Agent Helm’s 11 workflows for Claude and Codex, with release approval gates and Python checks that detect changes to saved state before code and test reviews resume`,
      `Developed Agent Compass’s four research workflows, validating and preserving inputs in Python and testing exact salary calculations against an independent Ruby implementation`
    ]
  },

  // StudyMe
  {
    companyName: "StudyMe",
    country: "Australia",
    location: "Bangkok, Thailand (Remote)",
    companyInfo: `Melbourne-based student recruitment platform acquired by Wellspring International Education.`,
    positions: [
      {"position": "Technical Lead", "year": "Dec 2021 – Aug 2025"},
    ],
    details: [
      `Refactored a Laravel monolith's REST API for 90,000+ registered student accounts, adding versioned routes, service-repository layers, API resources, and a 330+ request Postman collection`,
      `Initiated and architected Wellspring 2.0 with a Laravel API and React frontend, reusing the Blade portal’s database of 12,000+ applications and setting up AWS hosting and CI/CD`,
      `Guided 7 developers through implementation and QA for Wellspring 2.0, provisioned an RDS read replica, and set up Bugsnag error tracking and CloudWatch alarms`,
      `Designed authentication, authorization, and payment workflows across the API platform, including JWT, social login, SSO, Stripe web checkout, and RevenueCat mobile subscriptions`,
      `Optimized backend queries, added Redis caching and SQS-backed workers, and built 30+ custom Artisan commands for automation and maintenance`,
      `Hardened StudyMe’s SMS verification against toll fraud with reCAPTCHA, Twilio Lookup screening, rate limits by IP and phone number, and short-lived OTP sessions`,
      `Eliminated hardcoded AWS credentials via OIDC-based GitHub Actions deploys for frontend and IAM instance roles for backend application access to AWS`
    ]
  },

  // Snappymob
  {
    companyName: "Snappymob",
    country: "Malaysia",
    location: "Yangon, Myanmar (Remote)",
    companyInfo: `Kuala Lumpur-based technology consultancy building web and mobile software for enterprise clients.`,
    positions: [
      {"position": "Full Stack Developer", "year": "Sep 2021 – Dec 2021"},
    ],
    details: [
      `Implemented iPay88 payments and multi-provider social sign-in for Tavis, an online tuition platform built on customized Moodle for web, mobile, and desktop clients`,
      `Identified limitations in Tavis’s Moodle-based backend and proposed a custom architecture, presenting implementation trade-offs to the project manager and CTO`
    ]
  },

  // Nexlabs
  {
    companyName: "Nexlabs",
    location: "Yangon, Myanmar (Hybrid)",
    companyInfo: `Yangon-based digital consultancy building web and mobile products for local and international clients.`,
    positions: [
      {"position": "Head of Engineering (FastForward, an e-commerce venture)", "year": "Dec 2020 – Sep 2021"},
      {"position": "Frontend & CMS Team Lead", "year": "Feb 2019 – Dec 2020"},
      {"position": "Senior Full Stack Developer", "year": "Aug 2018 – Feb 2019"},
      {"position": "Senior PHP Developer", "year": "Jun 2016 – Aug 2018"},
    ],
    details: [
      `Owned FastForward’s technical direction and product roadmap, selecting and adapting Bagisto to support multi-tenant storefronts and custom domains`,
      `Led 5–6 developers at Nexlabs, giving them autonomy over implementation while providing technical guidance, setting goals, and conducting performance reviews`,
      `Designed and built the backend for First National Insurance’s agency platform, including a 37-endpoint mobile API, ACE Core policy sync, and three-tier commission calculations`,
      `Replaced repetitive, inconsistent scaffolding with a 10+ command Artisan toolkit generating full CRUD admin pages and API controllers, adopted team-wide`,
      `Built AnyMart's Myanmar e-commerce platform on heavily customized OpenCart, implementing four payment modules for Wave Money and KBZ Bank's Visa, Mastercard, and MPU gateways`,
      `Built Recycle Myanmar's three-sided marketplace with a 60+ endpoint Laravel API, row locking for pickup acceptance, and a Nuxt.js business directory with a reverse-geocoded location picker`
    ]
  },

  // Global Wave Technology
  {
    companyName: "Global Wave Technology",
    location: "Yangon, Myanmar",
    companyInfo: `Yangon-based software company developing retail, HR, and e-government systems.`,
    positions: [
      {"position": "Senior Developer", "year": "Mar 2015 – Oct 2015"},
      {"position": "Developer", "year": "Apr 2014 – Mar 2015"},
      {"position": "Programmer", "year": "Mar 2013 – Apr 2014"},
      {"position": "Intern", "year": "Jan 2013 – Mar 2013"},
    ],
    details: [
      `Developed PHP web apps for business licensing, building permits, and revenue, working directly with Yangon City Development Committee (YCDC) staff on requirements and production support`,
      `Built C# desktop and Windows Mobile applications for YCDC, issuing MIFARE license cards and guiding staff to physical files with RFID/barcode scanning and audio-visual feedback`
    ]
  },
];

const VISIBLE_COUNT = 3;
const DETAILS_COUNT = 4;

const ExperienceEntry = ({ company }) => {
  const { visible: details, showAll, toggle } = useExpandableList(company.details, DETAILS_COUNT);
  const id = useId();

  return (
    <li>
      <div className="icon" aria-hidden="true">
        <i className="fa fa-briefcase"></i>
      </div>
      <div className="exp-company-header">
        <h4 id={`${id}-company`} className="exp-company poppins-font">
          {company.companyName}
          {company.country && (
            <>
              {" "}
              <span className="exp-company-country open-sans-font">({company.country})</span>
            </>
          )}
        </h4>
        {company.location && (
          <p className="exp-location open-sans-font">
            <span>{company.location}</span>
          </p>
        )}
      </div>
      {company.positions?.length > 0 && (
        <div className="exp-positions">
          {company.positions.map((item) => (
            <div key={item.year} className="exp-gutter">
              <h5 className="poppins-font">{item.position}</h5>
              <small className="exp-year open-sans-font">
                {item.year}
              </small>
            </div>
          ))}
        </div>
      )}
      {company.companyInfo && (
        <p className="open-sans-font exp-company-info">{company.companyInfo}</p>
      )}
      <ul id={`${id}-details`} className="exp-details open-sans-font">
        {details.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
      {company.details.length > DETAILS_COUNT && (
        <button
          type="button"
          className="exp-toggle-btn exp-details-toggle open-sans-font"
          aria-expanded={showAll}
          aria-controls={`${id}-details`}
          aria-describedby={`${id}-company`}
          onClick={toggle}
        >
          <i className={`fa fa-chevron-${showAll ? "up" : "down"}`} aria-hidden="true"></i>
          {showAll ? "Hide details" : "Show details"}
        </button>
      )}
    </li>
  );
};

const Experience = () => {
  const { visible: visibleContent, showAll, toggle: toggleExperience } = useExpandableList(experienceContent, VISIBLE_COUNT);
  const id = useId();

  return (
    <>
      <ul id={id}>
        {visibleContent.map((company) => (
          <ExperienceEntry key={company.companyName} company={company} />
        ))}
      </ul>
      <div className="exp-toggle-area">
        <button
          type="button"
          className="exp-toggle-btn open-sans-font"
          aria-expanded={showAll}
          aria-controls={id}
          onClick={toggleExperience}
        >
          {showAll ? (
            <><i className="fa fa-chevron-up" aria-hidden="true"></i> Show less experience</>
          ) : (
            <><i className="fa fa-chevron-down" aria-hidden="true"></i> Show earlier experience</>
          )}
        </button>
      </div>
    </>
  );
};

export default Experience;
