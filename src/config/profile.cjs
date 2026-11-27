// Shared public identity. Consumed by Next.js and the static-content generator.
// Keep credentials and service keys out of this module.
const profile = {
  firstName: 'Myo Win',
  lastName: 'Thein',
  nickname: 'Martin',
  careerSince: 2013,
  workPreference: 'Remote / Hybrid',
  focus: 'Backend, Cloud & System Architecture',
  email: 'mwt.creative@gmail.com',
  legalContactEmail: 'martin@myowin.dev',
  languages: 'English (C1) · Burmese (Native)',
  position: 'Senior Full-Stack Engineer',
  roleTags: ['PHP', 'Laravel', 'Vue', 'AWS', 'DevOps'],
  city: 'Bangkok',
  country: 'Thailand',
  timezone: 'GMT+7',
  defaultSiteURL: 'https://myowin.dev',
  resumeURL: 'https://drive.google.com/file/d/1GXGGF_SNVm6FMNBKqhZ-I51G5SRFCfGG/view?usp=sharing',
  githubAccount: 'myowinthein',
  repositoryName: 'my-portfolio',
  mediumAccount: 'myowinthein',
  linkedinURL: 'https://linkedin.com/in/myowinthein/',
};

function createProfile(overrides = {}) {
  const values = { ...profile, ...overrides };
  const fullName = `${values.firstName} ${values.lastName}`;
  const githubURL = `https://github.com/${values.githubAccount}/`;
  return {
    ...values,
    fullName,
    seoName: `${fullName} (${values.nickname})`,
    address: `${values.city}, ${values.country}`,
    siteDomain: new URL(values.defaultSiteURL).host,
    githubURL,
    repositoryURL: `${githubURL}${values.repositoryName}`,
    mediumURL: `https://${values.mediumAccount}.medium.com/`,
    mediumFeedURL: `https://medium.com/feed/@${values.mediumAccount}/`,
  };
}

module.exports = { ...createProfile(), createProfile };
