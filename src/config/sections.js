import { menuLabels, seoName, metaDescription, summary, focus, address } from '../config';

export const sections = [
  { slug: 'home', path: '/', icon: 'fa-home', label: menuLabels.home, title: seoName, description: metaDescription },
  { slug: 'work', path: '/work', icon: 'fa-briefcase', label: menuLabels.work, title: `${menuLabels.work} | ${seoName}`, description: 'Selected projects, roles and contributions by ' + seoName + '.' },
  { slug: 'profile', path: '/profile', icon: 'fa-user', label: menuLabels.profile, title: `${menuLabels.profile} | ${seoName}`, description: `${focus}. ${summary[1]}` },
  { slug: 'writing', path: '/writing', icon: 'fa-pen-nib', label: menuLabels.writing, title: `${menuLabels.writing} | ${seoName}`, description: `Articles by ${seoName} on Medium.` },
  { slug: 'contact', path: '/contact', icon: 'fa-envelope-open', label: menuLabels.contact, title: `${menuLabels.contact} | ${seoName}`, description: `Contact ${seoName}, based in ${address}, about opportunities and projects.` },
];
