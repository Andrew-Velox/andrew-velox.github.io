import { ArrowUpRight } from 'lucide-react';
import { FooterLink } from './FooterLink';
import SakuraTree from './SakuraTree';
import DitherGlobe from './DitherGlobe';

const GitHubIcon = () => (
  <svg fill="currentColor" className="h-4 w-4 sm:h-5 sm:w-5" role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <title>GitHub</title>
    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
  </svg>
);

const XIcon = () => (
  <svg fill="currentColor" className="h-4 w-4 sm:h-5 sm:w-5" role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <title>X</title>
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
  <svg fill="currentColor" className="h-4 w-4 sm:h-5 sm:w-5" role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <title>LinkedIn</title>
    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
    <rect width="4" height="12" x="2" y="9" />
    <circle cx="4" cy="4" r="2" />
  </svg>
);

const socialLinks = [
  { icon: <XIcon />, href: 'https://x.com/mohabbat__vlx', label: 'X' },
  { icon: <GitHubIcon />, href: 'https://github.com/andrew-velox', label: 'GitHub' },
  { icon: <LinkedInIcon />, href: 'https://www.linkedin.com/in/mohabbatvlx/', label: 'LinkedIn' },
  { icon: <EmailIcon />, href: 'mailto:mohabbat.bd2020@gmail.com', label: 'Email' },
];

export default function DynamicFooter() {
  return (
    <footer className="footer-glass relative z-10 w-full overflow-hidden border-t border-white/10 bg-black/10 text-white backdrop-blur-xl">
      <div className="relative z-20 mx-auto max-w-5xl px-5 pt-16 text-center sm:px-8 sm:pt-24">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] opacity-55 sm:text-xs">
          Have a project in mind?
        </p>

        <h2 className="mt-5 whitespace-nowrap text-[clamp(3.25rem,11vw,7.5rem)] font-semibold leading-[0.9] tracking-[-0.075em]">
          Let&apos;s <span className="font-serif font-normal italic">talk</span>
        </h2>

        <p className="mx-auto mt-6 max-w-md text-sm leading-relaxed opacity-60 sm:mt-8 sm:text-base">
          Building things for the web, exploring ideas, and figuring things out along the way.
        </p>

        <div className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
          <a
            href="/contact"
            className="group inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-black transition-transform hover:scale-105"
          >
            Get in touch
            <ArrowUpRight
              className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </a>

          <div className="flex items-center gap-2">
            {socialLinks.map((link) => (
              <FooterLink
                key={link.label}
                {...link}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 hover:bg-white/15"
              />
            ))}
          </div>
        </div>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="https://count.getloli.com/@mohabbat-portfolio?name=mohabbat-portfolio&theme=booru-lewd&padding=4&offset=0&align=center&scale=1&pixelated=1&darkmode=0"
          alt="Visitor count"
          loading="lazy"
          className="mx-auto mt-8 h-10 w-auto object-contain sm:h-12"
        />
      </div>

      {/* The globe closes the page; the mascots and the tree stand along its bottom edge */}
      <div data-footer-globe="" className="relative mt-2 w-full">
        <DitherGlobe />

        <SakuraTree
          interactive={false}
          className="pointer-events-none absolute bottom-0 left-0 z-10 hidden h-40 w-[calc(200%_-_288px)] overflow-hidden sm:block lg:h-48 lg:w-[calc(200%_-_360px)]"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/mascots/pixel-cat.webp"
          alt="Sitting cat"
          loading="lazy"
          className="pointer-events-none absolute -bottom-2 left-8 z-20 hidden h-32 w-auto select-none drop-shadow-sm sm:block"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/mascots/sleepy-cat.webp"
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="pointer-events-none absolute bottom-0 right-[61px] z-20 hidden w-32 select-none sm:block lg:right-[97px]"
        />

        <p className="footer-glass absolute bottom-3 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/15 bg-black/60 px-3 py-1 text-[11px] text-white/80 backdrop-blur-md sm:text-xs">
          © {new Date().getFullYear()} Mohabbat
        </p>
      </div>
    </footer>
  );
}
