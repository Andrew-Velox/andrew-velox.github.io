'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import Carousel3D, { gradientFor } from './Carousel3D';
import ProjectModal, { type Project, type Category } from './ProjectModal';

const filters: { value: 'all' | Category; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'web', label: 'Web' },
  { value: 'tools', label: 'Tools' },
  { value: 'extension', label: 'Extensions' },
];

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function ProjectsCarousel({ projects }: { projects: Project[] }) {
  const [selected, setSelected] = useState<Project | null>(null);
  const [isSmall, setIsSmall] = useState(false);
  const [filter, setFilter] = useState<'all' | Category>('all');
  const [active, setActive] = useState(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const update = () => setIsSmall(window.innerWidth < 768);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const { images, labels, descriptions, tags, imageToProject } = useMemo(() => {
    const map = new Map<string, Project>();
    const images: string[] = [];
    const labels: string[] = [];
    const descriptions: string[] = [];
    const tags: string[][] = [];
    const visible = filter === 'all' ? projects : projects.filter((p) => p.category === filter);
    for (const p of visible) {
      if (p.image) {
        if (!map.has(p.image)) map.set(p.image, p);
        images.push(p.image);
        labels.push(p.title);
        descriptions.push(p.description);
        tags.push(p.tags);
      }
    }
    return { images, labels, descriptions, tags, imageToProject: map };
  }, [projects, filter]);

  // Counts per filter so each tab shows how many projects it holds.
  const counts = useMemo(() => {
    const withImage = projects.filter((p) => p.image);
    const result: Record<string, number> = { all: withImage.length };
    for (const f of filters) {
      if (f.value !== 'all') result[f.value] = withImage.filter((p) => p.category === f.value).length;
    }
    return result;
  }, [projects]);

  const open = useCallback(
    (i: number) => {
      const p = imageToProject.get(images[i]);
      if (p) setSelected(p);
    },
    [images, imageToProject]
  );

  const changeFilter = (value: 'all' | Category) => {
    if (value === filter) return;
    setFilter(value);
    setActive(0);
  };

  const label = labels[active] ?? '';
  const [c1, c2] = gradientFor(label);
  const total = images.length;
  const slide = reduceMotion ? 0 : 12;

  return (
    <>
      {/* Filter: one pill that slides between options */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div
          role="tablist"
          aria-label="Project filter"
          className="inline-flex max-w-full overflow-x-auto rounded-full border border-white/10 bg-white/[0.04] p-1 backdrop-blur"
        >
          {filters.map((f) => {
            const isActive = filter === f.value;
            return (
              <button
                key={f.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => changeFilter(f.value)}
                className={`relative shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 ${
                  isActive ? 'text-white' : 'text-white/55 hover:text-white'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="project-filter-pill"
                    className="absolute inset-0 rounded-full bg-red-600 shadow-[0_6px_20px_-6px_rgba(220,38,38,0.7)]"
                    transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 38 }}
                  />
                )}
                <span className="relative flex items-center gap-1.5">
                  {f.label}
                  <span className={`text-xs tabular-nums ${isActive ? 'text-white/80' : 'text-white/35'}`}>
                    {counts[f.value] ?? 0}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {total > 0 && (
          <p className="text-sm tabular-nums text-white/50" aria-live="polite">
            <span className="font-semibold text-white">{active + 1}</span> of {total}
          </p>
        )}
      </div>

      {/* Active project: title, summary and the way in */}
      <div className="mt-8 grid min-h-[7.5rem] items-end gap-5 sm:grid-cols-[1fr_auto]" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={label || 'none'}
            className="min-w-0"
            initial={{ opacity: 0, y: slide, filter: reduceMotion ? 'none' : 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -slide, filter: reduceMotion ? 'none' : 'blur(4px)' }}
            transition={{ duration: reduceMotion ? 0 : 0.24, ease: EASE }}
          >
            <span
              aria-hidden
              className="mb-3 block h-[3px] w-12 rounded-full"
              style={{ background: `linear-gradient(90deg, ${c1}, ${c2})` }}
            />
            <h3 className="truncate font-serif text-3xl font-semibold leading-tight text-white sm:text-4xl">
              {label || 'No projects yet'}
            </h3>
            {descriptions[active] && (
              <p className="mt-2 line-clamp-2 max-w-xl text-sm leading-relaxed text-white/60 sm:text-base">
                {descriptions[active]}
              </p>
            )}
          </motion.div>
        </AnimatePresence>

        {total > 0 && (
          <button
            type="button"
            onClick={() => open(active)}
            className="group inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:border-white/30 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
          >
            View project
            <svg
              aria-hidden
              viewBox="0 0 16 16"
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 8h10M9 4l4 4-4 4" />
            </svg>
          </button>
        )}
      </div>

      {/* Stage: a soft glow in the active project's colors sits behind the carousel */}
      <div className="relative mt-4 h-[340px] w-full min-w-0 overflow-hidden rounded-3xl md:h-[420px] lg:h-[480px]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 transition-[background] duration-700"
          style={{
            background: `radial-gradient(60% 55% at 50% 58%, ${c1}30, transparent 70%), radial-gradient(40% 40% at 50% 100%, ${c2}22, transparent 75%)`,
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/40 to-transparent"
        />

        {total > 0 ? (
          <Carousel3D
            images={images}
            labels={labels}
            descriptions={descriptions}
            cardW={isSmall ? 220 : 340}
            cardH={isSmall ? 200 : 270}
            radius={isSmall ? 260 : 400}
            onCardClick={open}
            crisp
            onActiveChange={setActive}
          />
        ) : (
          <div className="relative flex h-full items-center justify-center text-center">
            <div>
              <p className="font-serif text-xl text-white">Nothing in this category yet</p>
              <button
                type="button"
                onClick={() => changeFilter('all')}
                className="mt-3 text-sm font-medium text-red-400 underline underline-offset-4 hover:text-red-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
              >
                Show all projects
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Tags for the project in front */}
      <div className="mt-4 min-h-[3rem] overflow-hidden" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.ul
            key={label || 'none'}
            className="flex flex-wrap gap-2"
            initial={{ opacity: 0, y: -slide }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: slide }}
            transition={{ duration: reduceMotion ? 0 : 0.22, ease: EASE }}
          >
            {(tags[active] ?? []).map((t) => (
              <li
                key={t}
                className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-medium text-white/80 sm:text-sm"
              >
                <span
                  aria-hidden
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
                />
                {t}
              </li>
            ))}
          </motion.ul>
        </AnimatePresence>
      </div>

      {/* Portal to <body>: the card's frosted-glass frame (backdrop-filter) would otherwise
          become the containing block for this `position: fixed` overlay and offset it. */}
      {selected && createPortal(<ProjectModal project={selected} onClose={() => setSelected(null)} />, document.body)}
    </>
  );
}