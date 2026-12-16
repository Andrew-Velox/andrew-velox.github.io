// The social icons, shared by the profile header and the footer.
// Hovering one shows a card; add `preview: '/images/social/name.webp'` to show a screenshot of the profile instead.

import { SiPinterest, SiThreads } from 'react-icons/si';

const GitHubIcon = () => (
  <svg fill="currentColor" className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
  </svg>
);

const XIcon = () => (
  <svg fill="currentColor" className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
  </svg>
);

const EmailIcon = () => (
  <svg
    className="h-4 w-4 sm:h-5 sm:w-5"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7" />
    <rect x="2" y="4" width="20" height="16" rx="2" />
  </svg>
);

const LinkedInIcon = () => (
  <svg fill="currentColor" className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
    <rect width="4" height="12" x="2" y="9" />
    <circle cx="4" cy="4" r="2" />
  </svg>
);

export const socialLinks = [
  { icon: <XIcon />, href: 'https://x.com/mohabbat__vlx', label: 'X', handle: '@mohabbat__vlx', action: 'Follow on X', color: '#2b2b31', preview: '/images/social/x.webp' },
  { icon: <GitHubIcon />, href: 'https://github.com/andrew-velox', label: 'GitHub', handle: 'andrew-velox', action: 'See the code', color: '#30363d', preview: '/images/social/github.webp' },
  { icon: <LinkedInIcon />, href: 'https://www.linkedin.com/in/mohabbatvlx/', label: 'LinkedIn', handle: 'in/mohabbatvlx', action: 'Connect on LinkedIn', color: '#0a66c2' },
  { icon: <SiThreads className="h-4 w-4 sm:h-5 sm:w-5" />, href: 'https://www.threads.com/@mohabbat__vlx', label: 'Threads', handle: '@mohabbat__vlx', action: 'Follow on Threads', color: '#2b2b31' },
  { icon: <SiPinterest className="h-4 w-4 sm:h-5 sm:w-5" />, href: 'https://www.pinterest.com/V3LOX/', label: 'Pinterest', handle: 'V3LOX', action: 'See the pins', color: '#e60023' },
  { icon: <EmailIcon />, href: 'mailto:mohabbat.bd2020@gmail.com', label: 'Email', handle: 'mohabbat.bd2020@gmail.com', action: 'Send an email', color: '#2f66e0' },
];
