'use client';

import { motion, useReducedMotion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';

export type IconTab<T> = { value: T; label: string; icon: LucideIcon; count?: number };

/**
 * A macOS-style segmented control: icons only, and the picked one opens up to show its name (and count).
 * Used by the project and skill filters.
 */
export default function IconTabs<T extends string | null>({
  id,
  label,
  tabs,
  value,
  onChange,
  className = '',
}: {
  /** Unique per control, so each one has its own sliding highlight. */
  id: string;
  label: string;
  tabs: IconTab<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <div
      role="group"
      aria-label={label}
      className={`flex w-fit max-w-full gap-0.5 rounded-xl border border-white/10 bg-white/[0.05] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] ${className}`}
    >
      {tabs.map((tab) => {
        const on = value === tab.value;
        const Icon = tab.icon;
        return (
          <button
            key={tab.label}
            type="button"
            aria-pressed={on}
            aria-label={tab.count === undefined ? tab.label : `${tab.label}, ${tab.count}`}
            onClick={() => onChange(tab.value)}
            className={`group relative flex h-9 min-w-9 items-center justify-center gap-2 rounded-lg transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-red-500 sm:h-10 sm:min-w-11 ${
              on ? 'px-3 text-white sm:px-4' : 'text-white/50 hover:text-white'
            }`}
          >
            {on && (
              <motion.span
                layoutId={id}
                className="absolute inset-0 rounded-lg border border-white/15 bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]"
                transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 40 }}
              />
            )}
            <Icon className="relative h-4 w-4 shrink-0 sm:h-[18px] sm:w-[18px]" strokeWidth={1.75} aria-hidden />
            {on ? (
              <span className="relative flex items-center gap-1.5 text-[13px] font-medium sm:text-sm">
                {tab.label}
                {tab.count !== undefined && <span className="font-mono text-[11px] tabular-nums text-white/50">{tab.count}</span>}
              </span>
            ) : (
              // Name on hover, for mouse users
              <span aria-hidden className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-white/10 bg-[#1f1f22] px-2 py-1 text-xs text-white [@media(hover:hover)]:group-hover:block">
                {tab.label}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
