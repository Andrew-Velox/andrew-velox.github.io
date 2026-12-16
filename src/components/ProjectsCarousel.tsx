'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Code, Globe, LayoutGrid, Puzzle, Wrench } from 'lucide-react';
import IconTabs from './ui/IconTabs';
import Carousel3D from './Carousel3D';
import ProjectModal, { addressOf, type Project, type Category } from './ProjectModal';

const filters = [
  { value: 'all', label: 'All', icon: LayoutGrid },
  { value: 'web', label: 'Web', icon: Globe },
  { value: 'tools', label: 'Tools', icon: Wrench },
  { value: 'extension', label: 'Extensions', icon: Puzzle },
] satisfies { value: 'all' | Category; label: string; icon: typeof Globe }[];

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

  const { images, labels, addresses, imageToProject } = useMemo(() => {
    const map = new Map<string, Project>();
    const images: string[] = [];
    const labels: string[] = [];
    const addresses: string[] = [];
    const visible = filter === 'all' ? projects : projects.filter((p) => p.category === filter);
    for (const p of visible) {
      if (p.image) {
        if (!map.has(p.image)) map.set(p.image, p);
        images.push(p.image);
        labels.push(p.title);
        addresses.push(addressOf(p));
      }
    }
    return { images, labels, addresses, imageToProject: map };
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

  const current = imageToProject.get(images[active]);
  const total = images.length;
  const slide = reduceMotion ? 0 : 8;
  const twoDigits = (n: number) => String(n).padStart(2, '0');

  // Square-ish glass controls, the same material as the window on the cards
  const glassButton =
    'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/[0.07] text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] transition-colors hover:bg-white/[0.14] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500';

  return (
    <>
      <div className="relative flex items-center justify-center">
        <IconTabs<'all' | Category>
          id="project-filter-pill"
          label="Project filter"
          tabs={filters.map((f) => ({ ...f, count: counts[f.value] ?? 0 }))}
          value={filter}
          onChange={changeFilter}
        />

        {total > 0 && (
          <p className="absolute right-0 hidden font-mono text-xs tabular-nums text-white/40 sm:block" aria-live="polite">
            <span className="text-white">{twoDigits(active + 1)}</span> / {twoDigits(total)}
          </p>
        )}
      </div>

      {/* Stage: plain page background, so the screenshots are the only colour */}
      <div className="relative mt-6 h-[190px] w-full min-w-0 overflow-hidden md:h-[280px]">
        {total > 0 ? (
          <Carousel3D
            images={images}
            labels={labels}
            addresses={addresses}
            cardW={isSmall ? 260 : 380}
            cardH={isSmall ? 162 : 224}
            radius={isSmall ? 320 : 460}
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

      {/* Details of the project in front: no box, centred under its screenshot */}
      {current && (
        <div className="mt-5 text-center" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current.title}
              initial={{ opacity: 0, y: slide }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -slide }}
              transition={{ duration: reduceMotion ? 0 : 0.18, ease: EASE }}
            >
              <h3 className="truncate font-serif text-2xl font-medium leading-tight text-white sm:text-3xl">{current.title}</h3>
              <p className="mx-auto mt-2 line-clamp-1 max-w-md text-sm leading-6 text-white/60">{current.description}</p>

              {/* One row of plain text, so the height is the same from project to project */}
              <ul className="mx-auto mt-3 flex h-5 max-w-full flex-wrap justify-center overflow-hidden" aria-label="Technologies used">
                {current.tags.map((t, i) => (
                  <li key={t} className="font-mono text-xs leading-5 text-white/40">
                    {i > 0 && <span aria-hidden className="px-2 text-white/20">·</span>}
                    {t}
                  </li>
                ))}
              </ul>

              <div className="mt-5 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => open(active)}
                  className="group inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-white px-5 text-sm font-semibold text-black transition-colors hover:bg-white/85 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
                >
                  View project
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
                </button>
                {current.github && (
                  <a href={current.github} target="_blank" rel="noopener noreferrer" aria-label={`${current.title} source code`} className={`${glassButton} w-10`}>
                    <Code className="h-4 w-4" aria-hidden />
                  </a>
                )}
                {current.link && (
                  <a href={current.link} target="_blank" rel="noopener noreferrer" aria-label={`${current.title} live site`} className={`${glassButton} w-10`}>
                    <ArrowUpRight className="h-4 w-4" aria-hidden />
                  </a>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      )}

      {/* Portal to <body>: the card's frosted-glass frame (backdrop-filter) would otherwise
          become the containing block for this `position: fixed` overlay and offset it. */}
      {selected && createPortal(<ProjectModal project={selected} onClose={() => setSelected(null)} />, document.body)}
    </>
  );
}
