'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';

const sections = [
  { id: 'overview', label: 'Overview' },
  { id: 'experience', label: 'Experience' },
  { id: 'open-source', label: 'Open Source' },
  { id: 'projects', label: 'Projects' },
  { id: 'skills', label: 'Skills' },
  { id: 'activities', label: 'Activities' },
  { id: 'github', label: 'GitHub' },
];

export default function PageContentsNav() {
  const [active, setActive] = useState('overview');
  const reduceMotion = useReducedMotion();

  const railPath = `${sections.slice(1).reduce((path, _, index) => {
    const y = 20 + index * 40;
    return `${path} C 7 ${y + 6}, 15 ${y + 6}, 15 ${y + 12} V ${y + 14} C 15 ${y + 20}, 7 ${y + 20}, 7 ${y + 27} V ${y + 40}`;
  }, 'M 7 20')}`;

  useEffect(() => {
    const targets = sections
      .map(({ id }) => document.getElementById(id))
      .filter((target): target is HTMLElement => target !== null);
    if (!targets.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: '-18% 0px -68% 0px', threshold: 0 },
    );

    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="contents">
      <nav
        aria-label="On this page"
        className="sticky top-24 z-30 col-start-1 row-start-1 hidden h-fit w-[142px] py-1 text-white xl:block"
      >
        <ul className="relative">
          <li aria-hidden="true" className="pointer-events-none absolute inset-0 list-none">
            <svg
              className="absolute left-0 top-0 h-full w-6 overflow-visible"
              viewBox={`0 0 24 ${sections.length * 40}`}
              preserveAspectRatio="none"
            >
              <path d={railPath} fill="none" stroke="rgba(255,255,255,0.13)" strokeWidth="1" />
            </svg>
            <motion.span
              className="absolute left-0 top-0 z-20 h-[9px] w-[9px] rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.55)]"
              initial={false}
              style={{
                offsetPath: `path('${railPath}')`,
                offsetAnchor: 'center',
                offsetRotate: '0deg',
              }}
              animate={{ offsetDistance: `${(sections.findIndex(({ id }) => id === active) / (sections.length - 1)) * 100}%` }}
              transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 360, damping: 30, mass: 0.7 }}
            />
          </li>
          {sections.map(({ id, label }) => (
            <li key={id} className="relative h-10">
              <a
                href={`#${id}`}
                aria-current={active === id ? 'location' : undefined}
                className={`group relative z-10 flex h-10 items-center pl-5 text-[13px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                  active === id ? 'text-white' : 'text-white/45 hover:text-white/80'
                }`}
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
