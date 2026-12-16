'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import { motion, useReducedMotion } from 'framer-motion';
import { gradientFor } from './Carousel3D';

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

const categoryLabels: Record<Category, string> = {
  web: 'Web',
  tools: 'Tool',
  extension: 'Extension',
};

// Formal kanji numerals — the style used on official documents & seals
const kanjiNumerals = ['壱', '弐', '参', '四', '伍', '六', '七', '八', '九', '拾'];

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

  const kanji = kanjiNumerals[project.id - 1] ?? String(project.id);
  const [c1, c2] = gradientFor(project.title);
  const duration = reduceMotion ? 0 : 0.28;

  return (
    <div
      className="theme-flip fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
    >
      <motion.div
        className="absolute inset-0 bg-black/80 backdrop-blur-md"
        onClick={onClose}
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration }}
      />

      <motion.div
        ref={panelRef}
        className="relative z-10 grid max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-white/10 bg-[#0e0e0e] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] md:grid-cols-[1.1fr_1fr] md:overflow-hidden"
        initial={{ opacity: 0, y: reduceMotion ? 0 : 24, scale: reduceMotion ? 1 : 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Close */}
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close project details"
          className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white/80 backdrop-blur transition-colors hover:border-white/40 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {/* Visual */}
        <div className="relative aspect-[16/10] w-full bg-[#111] md:aspect-auto md:min-h-[32rem]">
          {project.image && (
            <Image
              src={project.image}
              alt={project.title}
              fill
              sizes="(min-width: 768px) 55vw, 100vw"
              className="object-cover"
              priority
            />
          )}
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background: `linear-gradient(to top, #0e0e0ecc 0%, transparent 45%), linear-gradient(135deg, ${c1}22, transparent 55%)`,
            }}
          />
          <div
            className="absolute left-4 top-4 flex h-12 w-12 select-none items-center justify-center rounded-lg border-2 border-red-600/80 bg-[#0e0e0e]/80 text-xl font-bold text-red-500 backdrop-blur-sm"
            aria-hidden="true"
          >
            {kanji}
          </div>
          <span className="absolute bottom-4 left-4 rounded-full border border-white/20 bg-black/55 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
            {categoryLabels[project.category] ?? project.category}
          </span>
        </div>

        {/* Details */}
        <div className="flex flex-col p-7 sm:p-9 md:overflow-y-auto">
          <span
            aria-hidden
            className="mb-4 block h-[3px] w-12 rounded-full"
            style={{ background: `linear-gradient(90deg, ${c1}, ${c2})` }}
          />

          <h2
            id="project-modal-title"
            className="pr-12 font-serif text-3xl font-semibold leading-tight tracking-tight text-white md:text-4xl"
          >
            {project.title}
          </h2>

          <p className="mt-5 max-w-prose text-base leading-relaxed text-white/70">{project.description}</p>

          {project.tags.length > 0 && (
            <ul className="mt-7 flex flex-wrap gap-2" aria-label="Technologies used">
              {project.tags.map((tag) => (
                <li
                  key={tag}
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-sm text-white/85"
                >
                  <span
                    aria-hidden
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
                  />
                  {tag}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-auto flex flex-wrap items-center gap-3 pt-9">
            {project.link && (
              <a
                href={project.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_24px_-8px_rgba(220,38,38,0.8)] transition-colors hover:bg-red-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Visit live site
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                  />
                </svg>
              </a>
            )}
            {project.github && (
              <a
                href={project.github}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.05] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:border-white/40 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
              >
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.17 6.839 9.49.5.092.682-.217.682-.482 0-.237-.008-.866-.013-1.7-2.782.603-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.463-1.11-1.463-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.336-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.578 9.578 0 0112 6.836c.85.004 1.705.114 2.504.336 1.909-1.294 2.747-1.025 2.747-1.025.546 1.377.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C19.138 20.167 22 16.418 22 12c0-5.523-4.477-10-10-10z"
                  />
                </svg>
                Source code
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="ml-auto rounded-full px-3 py-2 text-sm text-white/50 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
            >
              閉じる
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}