import { experienceYears } from "../utils/experience";
import { projectSlugs } from "./components/portfolio/projectSlugs";

// Public identity is shared with the static-content generator.
// Edit src/config/profile.cjs to update it everywhere.
import profile from './config/profile.cjs';

export const {
  firstName, lastName, nickname, fullName, seoName, careerSince,
  workPreference, focus, email, legalContactEmail, languages, position, roleTags,
  city, country, address, timezone, defaultSiteURL, siteDomain,
  resumeURL, githubURL, repositoryURL, mediumURL, mediumFeedURL, linkedinURL,
} = profile;

export const totalExperiences = experienceYears(careerSince, 1); // subtract 1 for gap year
export const totalDeliveredProjects = Object.keys(projectSlugs).length;
export const siteURL = process.env.NEXT_PUBLIC_SITE_URL || defaultSiteURL;

// social links rendered by the Social component
export const socialLinks = [
  { label: "LinkedIn", iconName: "fa-brands fa-linkedin", link: linkedinURL },
  { label: "GitHub", iconName: "fa-brands fa-github", link: githubURL },
  { label: "Medium", iconName: "fa-brands fa-medium", link: mediumURL },
];

// navigation
export const menuLabels = {
  home: "Home",
  work: "Work",
  profile: "Profile",
  writing: "Writing",
  contact: "Contact",
};

// summary — first paragraph is reused as the SEO meta description
export const summary = [
  `${position} with ${totalExperiences}+ years building and owning backend-heavy SaaS products, from database and API design through cloud deployment and production reliability.`,
  `Owns projects and platforms end to end, alone or with a small team, driving technical decisions independently with strong product judgment.`,
  `Most recently led backend delivery for StudyMe, a student-university matching platform, through its acquisition by Wellspring International Education.`,
];

// meta
export const metaTitle = `${seoName}, ${position}`
export const metaDescription = summary[0];
export const metaImage = `${siteURL}/assets/img/hero/meta.jpeg`
export const metaImageAlt = 'Myo Win Thein seated outdoors in front of a row of cafés';

// contact — EmailJS service + reCAPTCHA v2 (public client-side keys; see CLAUDE.md)
export const emailjsServiceId = process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID?.trim();
export const emailjsTemplateId = process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID?.trim();
export const emailjsPublicKey = process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY?.trim();
export const recaptchaSiteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY?.trim();
