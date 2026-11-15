import React, { useId } from "react";
import useExpandableList from "../../hooks/useExpandableList";

export const experienceContent = [
  // StudyMe
  {
    companyName: "StudyMe",
    country: "Australia",
    location: "Bangkok, Thailand (Remote)",
    companyInfo: "Melbourne-based AI-driven platform matching students with universities, acquired by Wellspring International.",
    positions: [
      {"position": "Technical Lead", "year": "Dec 2021 – Aug 2025"},
    ],
    details: [
      `Refactored a non-standard Laravel codebase into a versioned REST API architecture, adding service-repository layers, API resources, and a 330+ request Postman collection from scratch`,
      `Designed authentication, authorization, and payment workflows across the API platform, including JWT, social login, SSO, Stripe web checkout, and RevenueCat mobile subscriptions`,
      `Improved backend performance with query optimization, Redis caching, and SQS-backed workers, including 30+ custom commands, 20+ running on schedule`,
      `Built observability across the codebase and servers for StudyMe and Wellspring 2.0, pairing Bugsnag error tracking with CloudWatch infrastructure alarms`,
      `Secured RDS against brute-force login attempts spotted in logs with a self-hosted OpenVPN gateway, plus encryption across Elastic Beanstalk, S3, and SQS`,
      `Eliminated hardcoded AWS credentials via OIDC-based GitHub Actions deploys for frontend and IAM instance roles for backend application access to AWS`,
      `Defended against SMS toll fraud on OTP verification with Twilio carrier filtering, rate limiting, session tokens, and reCAPTCHA`,
      `Stopped fake-email signups from driving up SES bounce rates, gating login behind NeverBounce validation and signature-verified SNS webhooks`,
      `Founded and architected Wellspring 2.0, replacing an unsupportable legacy Blade stack with a decoupled Laravel API and React frontend, then provisioned AWS infrastructure and CI/CD`,
      `Guided implementation and QA for 7 developers through the Wellspring 2.0 rewrite, adding an RDS read replica and cutting the backend codebase roughly 23%`,
      `Linked StudyMe and Wellspring databases across separate AWS accounts and regions (US, AU) for read-only cross-platform school data, peering VPCs to cut latency`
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
      `Shipped backend integrations for Tavis, an online tuition platform on a customized Moodle CMS, implementing iPay88 payments and multi-provider social auth for web, mobile, and desktop`,
      `Identified limitations in the CMS-based system and proposed a custom backend structure, presenting technical trade-offs to the PM and CTO to support implementation decisions`
    ]
  },

  // Nexlabs
  {
    companyName: "Nexlabs",
    location: "Yangon, Myanmar (Hybrid)",
    companyInfo: `Yangon-based digital consultancy delivering measurable solutions through strategy, engineering and UX.`,
    positions: [
      {"position": "Head of Engineering (FastForward, an e-commerce initiative)", "year": "Dec 2020 – Sep 2021"},
      {"position": "Frontend & CMS Team Lead", "year": "Feb 2019 – Dec 2020"},
      {"position": "Senior Full Stack Developer", "year": "Aug 2018 – Feb 2019"},
      {"position": "Senior PHP Developer", "year": "Jun 2016 – Aug 2018"},
    ],
    details: [
      `Solo-architected the backend for FNI, an insurance agency platform for First National Insurance, with a 37-endpoint mobile API, ACE Core sync, and 3-tier commission calculations`,
      `Replaced repetitive, inconsistent scaffolding with a 10+ command Artisan toolkit generating full CRUD admin pages and API controllers, adopted team-wide`,
      `Implemented the backend for AnyMart, a heavily customized OpenCart e-commerce platform for Myanmar, integrating Wave Money and KBZ Bank's Visa, Mastercard, and MPU gateways`,
      `Delivered the backend and Nuxt.js frontend for Recycle Myanmar (GrabRecycle), a 59-endpoint, three-sided marketplace with a live, reverse-geocoded pickup-location picker`,
      `Led a team of 5-6 developers with an autonomous structure, providing technical and personal support as needed while running goal-setting and performance reviews`,
      `Served as the founding engineer for FastForward, owning the technical vision, framework selection, and product roadmap until external disruption halted operations in 2021`
    ]
  },

  // Global Wave Technology
  {
    companyName: "Global Wave Technology",
    location: "Yangon, Myanmar",
    companyInfo: `Yangon-based software company delivering retail and HR systems with web and multi-platform integration.`,
    positions: [
      {"position": "Senior Developer", "year": "Mar 2015 – Oct 2015"},
      {"position": "Developer", "year": "Apr 2014 – Mar 2015"},
      {"position": "Programmer", "year": "Mar 2013 – Apr 2014"},
      {"position": "Intern", "year": "Jan 2013 – Mar 2013"},
    ],
    details: [
      `Built eGovernment web applications for business licensing, building permits, and revenue services, enabling citizens to complete regulatory workflows online`,
      `Developed C# systems for YCDC field operations, integrating ACR1252U smart card readers and Motorola MC3190-Z RFID/barcode handhelds for license and document tracking`
    ]
  },
];

const VISIBLE_COUNT = 3;
const DETAILS_COUNT = 4;

const ExperienceEntry = ({ company, showCurrentDemo = false }) => {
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
        <p className="exp-location open-sans-font">
          <i className="fa fa-map-marker-alt" aria-hidden="true"></i>
          <span>{company.location}</span>
        </p>
      </div>
      <div className="exp-positions">
        {company.positions.map((item) => (
          <div key={item.year} className="exp-gutter">
            <h5 className="poppins-font">{item.position}</h5>
            <small className="exp-year open-sans-font">
              <i className="fa fa-calendar" aria-hidden="true"></i>
              {item.year}
              {/* Temporary visual preview; the career dates remain unchanged. */}
              {showCurrentDemo && <span className="profile-current-demo">Current</span>}
            </small>
          </div>
        ))}
      </div>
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
        {visibleContent.map((company, index) => (
          <ExperienceEntry key={company.companyName} company={company} showCurrentDemo={index === 0} />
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
