'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface SocialProfile {
  icon: React.ReactNode;
  href: string;
  label: string;
  handle: string;
  /** What the link does, shown under the handle */
  action: string;
  /** The platform's colour, for the card's banner */
  color: string;
  /** A screenshot of the profile (in /public). Without one, a card is drawn from the fields above. */
  preview?: string;
}

const W = 240;
const H = 148;
const GAP = 14;
const BLOB = 22;
const SURFACE = '#26262b';
const SPRING = { type: 'spring', stiffness: 320, damping: 25, mass: 0.85 } as const;

/** A social icon that pops a preview of the profile out of itself on hover or keyboard focus. */
export function FooterLink({ className = '', ...profile }: SocialProfile & { className?: string }) {
  const { icon, href, label } = profile;
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const timer = useRef<number>(undefined);
  const mail = href.startsWith('mailto:');

  const open = (el: HTMLElement) => {
    window.clearTimeout(timer.current);
    setAnchor(el.getBoundingClientRect());
  };
  const close = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAnchor(null), 100);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // The card is placed on the screen, so it goes as soon as the page moves under it
  useEffect(() => {
    if (!anchor) return;
    const hide = () => setAnchor(null);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && hide();
    window.addEventListener('scroll', hide, { passive: true });
    window.addEventListener('resize', hide);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', hide);
      window.removeEventListener('resize', hide);
      window.removeEventListener('keydown', onKey);
    };
  }, [anchor]);

  return (
    <>
      <a
        href={href}
        target={mail ? undefined : '_blank'}
        rel={mail ? undefined : 'noopener noreferrer'}
        aria-label={label}
        // Mouse only: a tap on a phone should go straight to the profile
        onPointerEnter={(e) => e.pointerType === 'mouse' && open(e.currentTarget)}
        onPointerLeave={close}
        onFocus={(e) => e.currentTarget.matches(':focus-visible') && open(e.currentTarget)}
        onBlur={close}
        className={`transition-colors text-current opacity-80 hover:opacity-100 ${className}`}
      >
        {icon}
      </a>
      <Preview anchor={anchor} profile={profile} />
    </>
  );
}

/** Drawn into <body>, so no footer or bar can clip it */
function Preview({ anchor, profile }: { anchor: DOMRect | null; profile: SocialProfile }) {
  const still = useReducedMotion();
  const filter = `goo-${useId().replace(/:/g, '')}`;
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // Keep the last position, so the card can shrink back into its icon while leaving
  const last = useRef<DOMRect | null>(null);
  if (anchor) last.current = anchor;
  const at = anchor ?? last.current;
  if (!mounted || !at) return null;

  const cx = at.left + at.width / 2;
  const below = at.top < H + GAP + 8; // no room above
  const x = Math.min(Math.max(8, cx - W / 2), window.innerWidth - W - 8);
  const y = below ? at.bottom + GAP : at.top - GAP - H;
  // Where it grows from: just off the icon, so the icon stays in sight
  const from = { x: cx - W / 2, y: (below ? at.bottom : at.top) - H / 2, scale: 0.16, opacity: 0 };
  const to = { x, y, scale: 1, opacity: 1 };
  const move = still ? { duration: 0 } : SPRING;

  // The liquid layer only needs to cover the card and the icon
  const box = { left: Math.min(x, at.left) - 24, top: Math.min(y, at.top) - 24 };
  const size = { width: Math.max(x + W, at.right) + 24 - box.left, height: Math.max(y + H, at.bottom) + 24 - box.top };
  const blob = { x: cx - BLOB / 2 - box.left, y: (below ? at.bottom : at.top) - BLOB / 2 - box.top };

  return createPortal(
    <AnimatePresence>
      {anchor && (
        <motion.div key="preview" aria-hidden className="pointer-events-none" exit={{ opacity: 0, transition: { duration: 0.15 } }}>
          {!still && (
            <>
              <svg className="absolute h-0 w-0">
                <filter id={filter}>
                  <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
                  <feColorMatrix in="blur" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9" />
                </filter>
              </svg>
              <div className="fixed z-[80]" style={{ ...box, ...size, filter: `url(#${filter})` }}>
                {/* The drop that stretches between the icon and the card */}
                <motion.span
                  className="absolute left-0 top-0 rounded-full"
                  style={{ width: BLOB, height: BLOB, background: SURFACE }}
                  initial={{ ...blob, scaleX: 1, scaleY: 1, opacity: 1 }}
                  animate={{ x: blob.x, y: blob.y + (below ? GAP : -GAP), scaleX: 0.6, scaleY: 2, opacity: [1, 1, 0] }}
                  transition={{ duration: 0.45, times: [0, 0.55, 1], ease: 'easeOut' }}
                />
                <motion.span
                  className="absolute left-0 top-0 rounded-xl"
                  style={{ width: W, height: H, background: SURFACE }}
                  initial={{ ...from, x: from.x - box.left, y: from.y - box.top, opacity: 1 }}
                  animate={{ ...to, x: x - box.left, y: y - box.top }}
                  transition={move}
                />
              </div>
            </>
          )}

          <motion.div
            className="fixed left-0 top-0 z-[81] rounded-xl p-1.5 text-left text-white shadow-[0_14px_36px_-6px_rgba(0,0,0,0.65)]"
            style={{ width: W, height: H, background: SURFACE }}
            initial={from}
            animate={to}
            transition={move}
          >
            <Card profile={profile} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function Card({ profile }: { profile: SocialProfile }) {
  if (profile.preview) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={profile.preview} alt="" className="skeleton h-full w-full rounded-lg object-cover object-top" />;
  }
  return (
    <div className="relative h-full overflow-hidden rounded-lg bg-[#111113]">
      <div className="h-12" style={{ background: profile.color }} />
      <span className="absolute right-3 top-3.5">{profile.icon}</span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/profile/prof.jpg" alt="" className="absolute left-3 top-6 h-11 w-11 rounded-full object-cover ring-[3px] ring-[#111113]" />
      <div className="px-3 pt-6">
        <p className="truncate text-sm font-semibold leading-5">Mohabbat</p>
        <p className="truncate text-xs leading-4 text-white/55">{profile.handle}</p>
        <p className="mt-1.5 truncate text-xs leading-4 text-white/80">{profile.action} →</p>
      </div>
    </div>
  );
}
