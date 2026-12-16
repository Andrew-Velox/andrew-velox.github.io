'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, Code } from 'lucide-react';
import WindowBar from './ui/WindowBar';

export type Category = 'web' | 'tools' | 'extension';

export interface Project {
  id: number;
  title: string;
  description: string;
  tags: string[];
  category: Category;
  link?: string;
  github?: string;
  image?: string;
}

export const categoryLabels: Record<Category, string> = {
  web: 'Web',
  tools: 'Tool',
  extension: 'Extension',
};

// The live site as it would read in an address bar; the repository when there is no live site
export const addressOf = (p: Project) =>
  (p.link ?? p.github ?? '').replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/$/, '');

// Track scroll-lock depth so rapid modal open/close cycles (or future stacked
// modals) restore the original overflow value once instead of stomping it.
let scrollLockDepth = 0;
let savedOverflow = '';

function lockScroll() {
  if (scrollLockDepth === 0) {
    savedOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  scrollLockDepth += 1;
}

function unlockScroll() {
  if (scrollLockDepth === 0) return;
  scrollLockDepth -= 1;
  if (scrollLockDepth === 0) {
    document.body.style.overflow = savedOverflow;
  }
}

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface ProjectModalProps {
  project: Project | null;
  onClose: () => void;
}

export default function ProjectModal({ project, onClose }: ProjectModalProps) {
  const reduceMotion = useReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Scroll lock, Escape to close, and a simple focus trap.
  useEffect(() => {
    if (!project) return;
    lockScroll();
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      unlockScroll();
      previouslyFocused?.focus?.();
    };
  }, [project]);

  if (!project) return null;

  const duration = reduceMotion ? 0 : 0.24;
  const action =
    'inline-flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm sm:px-6 font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 sm:flex-none';

  return (
    <div
      className="theme-flip fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
    >
      <motion.div
        className="absolute inset-0 bg-black/70 backdrop-blur-md"
        onClick={onClose}
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration }}
      />

      {/* The card's glass window, opened up */}
      <motion.div
        ref={panelRef}
        className="relative z-10 flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-white/20 bg-[#1c1c1e]/80 p-1.5 pt-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_30px_80px_-20px_rgba(0,0,0,0.9)] backdrop-blur-2xl"
        initial={{ opacity: 0, y: reduceMotion ? 0 : 16, scale: reduceMotion ? 1 : 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="py-1">
          <WindowBar address={addressOf(project)} onClose={onClose} closeRef={closeRef} />
        </div>

        <div className="min-h-0 overflow-y-auto rounded-lg bg-[#111]">
          {project.image && (
            <div className="skeleton relative aspect-[1280/620] w-full">
              <Image src={project.image} alt={project.title} fill sizes="(min-width: 800px) 760px, 100vw" className="object-cover object-top" priority />
            </div>
          )}

          <div className="border-t border-white/10 p-5 sm:p-7">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="project-modal-title" className="font-serif text-2xl font-medium leading-tight text-white sm:text-3xl">
                {project.title}
              </h2>
              <span className="shrink-0 text-xs text-white/45">{categoryLabels[project.category]}</span>
            </div>

            <p className="mt-3 max-w-prose text-sm leading-relaxed text-white/65 sm:text-base">{project.description}</p>

            {project.tags.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-1.5" aria-label="Technologies used">
                {project.tags.map((tag) => (
                  <li key={tag} className="rounded-md bg-white/[0.06] px-2.5 py-1 font-mono text-xs text-white/70">
                    {tag}
                  </li>
                ))}
              </ul>
            )}

            {(project.link || project.github) && (
              <div className="mt-7 flex flex-wrap gap-2">
                {project.link && (
                  <a href={project.link} target="_blank" rel="noopener noreferrer" className={`${action} bg-white text-black hover:bg-white/85`}>
                    Visit live site
                    <ArrowUpRight className="h-4 w-4" aria-hidden />
                  </a>
                )}
                {project.github && (
                  <a href={project.github} target="_blank" rel="noopener noreferrer" className={`${action} border border-white/15 bg-white/[0.07] text-white hover:bg-white/[0.14]`}>
                    <Code className="h-4 w-4" aria-hidden />
                    Source code
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
