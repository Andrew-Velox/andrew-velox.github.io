'use client';

import { usePathname } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { FooterLink } from './FooterLink';
import { socialLinks } from './socialLinks';
import SakuraTree from './SakuraTree';
import DitherGlobe from './DitherGlobe';
import VisitorCounter from './VisitorCounter';
import SketchAvatar from './SketchAvatar';
import DoodleHint from './ui/DoodleHint';

export default function DynamicFooter() {
  // The contact page is the "let's talk" page already, so it goes without the globe footer
  const showGlobe = usePathname() !== '/contact';

  return (
    <>
      {showGlobe && (
        <footer className="footer-glass relative z-10 w-full overflow-hidden border-t border-white/10 bg-black/10 text-white backdrop-blur-xl sm:overflow-visible sm:pb-16">
          <div className="relative z-20 mx-auto max-w-5xl px-5 pt-16 text-center sm:px-8 sm:pt-24">
            <p className="font-mono text-[10px] uppercase tracking-[0.28em] opacity-55 sm:text-xs">
              Have a project in mind?
            </p>

            <h2 className="mt-5 whitespace-nowrap text-[clamp(3.25rem,11vw,7.5rem)] font-semibold leading-[0.9] tracking-[-0.075em]">
              {/* The avatar stands just after the words, sized with them, as if it were the one saying them */}
              <span className="relative inline-block">
                Let&apos;s <span className="font-serif font-normal italic">talk</span>
                <SketchAvatar
                  drawOnView
                  label="Drawing of Mohabbat, saying let's talk"
                  className="absolute bottom-[-0.04em] left-full ml-[0.14em] h-[1.45em] w-auto text-white/85 [--sketch-weight:2.6] sm:[--sketch-weight:1.7]"
                />
              </span>
            </h2>

            <p className="mx-auto mt-6 max-w-md text-sm leading-relaxed opacity-60 sm:mt-8 sm:text-base">
              Building things for the web, exploring ideas, and figuring things out along the way.
            </p>

            {/* Small screens have no sticky bar, so the visitor counter lives here */}
            <VisitorCounter className="pointer-events-none relative z-10 mx-auto -mb-0.5 mt-6 h-10 w-auto object-contain sm:hidden" />
            <div className="flex flex-col items-center gap-4 sm:mt-8">
              <a href="/contact" className="btn-rim btn-rim-blue">
                Get in touch
                <ArrowRight className="btn-rim-arrow h-4 w-4" aria-hidden="true" />
              </a>

              <div className="flex items-center gap-2">
                {socialLinks.map((link) => (
                  <FooterLink
                    key={link.label}
                    {...link}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 hover:bg-white/10 min-[380px]:h-11 min-[380px]:w-11"
                  />
                ))}
              </div>
            </div>

          </div>

          <div data-footer-globe="" className="relative mt-2 w-full sm:-mb-16 sm:overflow-hidden">
            <DitherGlobe />
            <DoodleHint id="satellite" point="down-right" className="left-[6%] top-1 sm:left-[calc(50%-21rem)]">
              grab the satellite, throw it
            </DoodleHint>

            <p className="footer-glass absolute bottom-3 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/15 bg-black/60 px-3 py-1 text-[11px] text-white/80 backdrop-blur-md sm:hidden">
              © {new Date().getFullYear()} Mohabbat
            </p>
          </div>
        </footer>
      )}

      {/* Sticky bar, from sm up */}
      <div className="fixed bottom-0 left-0 right-0 z-[60] hidden sm:block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/mascots/pixel-cat.webp"
          alt="Sitting cat"
          className="pointer-events-none absolute bottom-full left-8 z-20 -mb-5 h-32 w-auto select-none drop-shadow-sm"
          loading="lazy"
        />
        <SakuraTree
          interactive={false}
          className="pointer-events-none absolute bottom-full left-0 z-10 h-40 w-[calc(200%_-_288px)] overflow-hidden lg:h-48 lg:w-[calc(200%_-_360px)]"
          style={{ marginBottom: '-4px' }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/mascots/sleepy-cat.webp"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute bottom-full right-[61px] z-20 -mb-3.5 w-32 select-none lg:right-[97px]"
        />

        <div className="footer-glass relative flex h-16 w-full items-center justify-between gap-4 overflow-hidden border-t border-white/20 bg-white/5 px-8 text-sm text-white backdrop-blur-md">
          <div className="shrink-0 truncate opacity-80">
            © {new Date().getFullYear()} Mohabbat
          </div>

          <VisitorCounter className="h-12 w-auto shrink-0 object-contain" />

          <div className="flex shrink-0 items-center gap-4">
            {socialLinks.map((link) => (
              <FooterLink key={link.label} {...link} />
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
