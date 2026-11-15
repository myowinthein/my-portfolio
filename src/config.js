import { experienceYears } from "../utils/experience";
import PortfolioData from "./components/portfolio/portfolioData";

// personal information
export const firstName = 'Myo Win';
export const lastName = 'Thein';
export const nickname = 'Martin';
export const seoName = `${firstName} ${lastName} (${nickname})`;
export const careerSince = 2013;
export const workPreference = 'Remote / Hybrid';
export const focus = 'Backend, Cloud & System Architecture';
export const email = 'mwt.creative@gmail.com';
export const languages = 'English (C1) · Burmese (Native)';
export const position = 'Senior Full-Stack Engineer';
export const roleTags = ['PHP', 'Laravel', 'Vue', 'AWS', 'DevOps'];
export const address = 'Bangkok, Thailand';
export const timezone = 'GMT+7';
export const totalExperiences = experienceYears(careerSince, 1); // subtract 1 for gap year
export const totalDeliveredProjects = PortfolioData.reduce((count, category) => count + category.projects.length, 0);

// links
export const resumeURL = 'https://drive.google.com/file/d/1GXGGF_SNVm6FMNBKqhZ-I51G5SRFCfGG/view?usp=sharing';
export const facebookURL = 'https://facebook.com/myowinthein91/';
export const instagramURL = 'https://instagram.com/myowinthein91/';
export const githubURL = 'https://github.com/myowinthein/';
export const mediumURL = 'https://myowinthein.medium.com/';
export const linkedinURL = 'https://linkedin.com/in/myowinthein/';
export const siteURL = process.env.NEXT_PUBLIC_SITE_URL || 'https://myowin.dev'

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
  `Senior Full-Stack Engineer with ${totalExperiences}+ years building and owning backend-heavy SaaS products, from database and API design through cloud deployment and production reliability.`,
  `Owns projects and platforms end to end, alone or with a small team, driving technical decisions independently with strong product judgment.`,
  `Most recently led backend delivery for StudyMe, a student-university matching platform, through its acquisition by Wellspring International Education.`,
];

// meta
export const metaTitle = `${seoName}, ${position}`
export const metaDescription = summary[0];
export const metaImage = `${siteURL}/assets/img/hero/meta.jpeg`

// contact — EmailJS service + reCAPTCHA v2 (public client-side keys; see CLAUDE.md)
export const emailjsServiceId = 'service_ymrfc1k';
export const emailjsTemplateId = 'template_vnchh1m';
export const emailjsPublicKey = 'qf-Hdel_0um8Wj7YK';
export const recaptchaSiteKey = '6LcJXnAtAAAAAFpkoXk-BCJevn9CMXoxwjMKXWEY';

// blog
export const mediumFeedURL = 'https://medium.com/feed/@myowinthein/'

// toast
export const toastOptions = {
    position: "top-right",
    autoClose: 2000,
    hideProgressBar: false,
    closeOnClick: true,
    pauseOnHover: false,
    draggable: true,
    theme: "colored",
}