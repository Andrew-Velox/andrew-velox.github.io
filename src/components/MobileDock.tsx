'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Activity, Briefcase, FolderOpen, GitMerge, House, Moon, Sparkles, Sun, Trophy } from 'lucide-react';
import MusicPanel, { WaveIcon, type Track } from './MusicPlayer';
import { LIGHT_MODE_ENABLED, toggleTheme } from '../lib/toggleTheme';
import { clearHash } from '../lib/clearHash';

export type DockLink = { id: string; label: string };

const ICONS = {
  experience: Briefcase,
  'open-source': GitMerge,
  projects: FolderOpen,
  skills: Sparkles,
  activities: Trophy,
  github: Activity,
} as const;

const btn =
  'dock-btn relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-all duration-200 active:scale-90 min-[380px]:h-9 min-[380px]:w-9';

/**
 * Small screens: the notch is replaced by a floating glass dock at the bottom — home, one button per
 * section, then music and the light/dark toggle. It floats at the bottom edge and slides
 * away when the footer's globe comes into view.
 */
export default function MobileDock({
  links,
  active,
  onHome,
  tracks,
  playing,
  onPlayingChange,
}: {
  links: DockLink[];
  active: string | null;
  onHome: boolean;
  tracks: Track[];
  playing: boolean;
  onPlayingChange: (playing: boolean) => void;
}) {
  const [light, setLight] = useState(false);
  const [musicOpen, setMusicOpen] = useState(false);
  const [musicOn, setMusicOn] = useState(false); // the player is created the first time it is opened

  useEffect(() => {
    const root = document.documentElement;
    const read = () => setLight(root.classList.contains('light'));
    read();
    const mo = new MutationObserver(read);
    mo.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => mo.disconnect();
  }, []);

  // Step out of the way once the globe scrolls in, so the dock never covers it
  const [atEnd, setAtEnd] = useState(false);
  const pathname = usePathname(); // the footer differs per page, so look again after navigating
  useEffect(() => {
    setAtEnd(false);
    const globe = document.querySelector('[data-footer-globe]');
    if (!globe) return;
    const io = new IntersectionObserver(([entry]) => {
      setAtEnd(entry.isIntersecting);
      if (entry.isIntersecting) setMusicOpen(false);
    }, { rootMargin: '0px 0px -72px 0px' }); // the dock's own height plus its gap
    io.observe(globe);
    return () => io.disconnect();
  }, [pathname]);

  useEffect(() => {
    if (!musicOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMusicOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [musicOpen]);

  const openMusic = () => {
    setMusicOn(true);
    setMusicOpen((o) => !o);
  };

  return (
    <div
      inert={atEnd}
      className={`pointer-events-none fixed inset-x-0 z-[70] flex flex-col items-center gap-2 px-2 transition-[transform,opacity] duration-300 sm:hidden ${
        atEnd ? 'translate-y-[150%] opacity-0' : ''
      }`}
      style={{ bottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
    >
      {/* Music player card — stays mounted once opened so the song keeps playing when it is closed */}
      {musicOn && (
        <div
          id="dock-music"
          inert={!musicOpen}
          className={`theme-flip pointer-events-auto w-full max-w-[19.5rem] origin-bottom rounded-3xl border border-white/15 bg-white/10 p-3 text-white shadow-2xl backdrop-blur-2xl backdrop-saturate-150 transition-[opacity,transform] duration-200 ${
            musicOpen ? 'translate-y-0 scale-100 opacity-100' : 'pointer-events-none translate-y-2 scale-95 opacity-0'
          }`}
        >
          <MusicPanel tracks={tracks} enabled={musicOn} onPlayingChange={onPlayingChange} />
        </div>
      )}

      <div className="relative max-w-full">
        {/* The cat sits on the dock; it makes way for the music card */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/mascots/pixel-cat.webp"
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`pointer-events-none absolute bottom-full left-4 z-10 -mb-2.5 h-14 w-auto select-none drop-shadow-sm transition-opacity duration-200 ${
            musicOpen ? 'opacity-0' : ''
          }`}
        />
        <nav
          aria-label="Main"
          className="dock-glass pointer-events-auto flex max-w-full items-center gap-0.5 rounded-full border border-white/15 bg-white/10 p-1.5 text-white shadow-[0_8px_30px_rgba(0,0,0,0.35)] backdrop-blur-xl min-[380px]:gap-1"
        >
          <Link
            href="/"
            aria-label="Home"
            aria-current={onHome && !active ? 'page' : undefined}
            onClick={(e) => {
              setMusicOpen(false);
              if (onHome) {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
                clearHash();
              }
            }}
            className={btn}
            data-on={onHome && !active ? '' : undefined}
          >
            <House className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
          </Link>

          {links.map((l) => {
            const Icon = ICONS[l.id as keyof typeof ICONS];
            const on = active === l.id;
            return (
              <Link
                key={l.id}
                href={`/#${l.id}`}
                aria-label={l.label}
                aria-current={on ? 'location' : undefined}
                onClick={() => setMusicOpen(false)}
                className={btn}
                data-on={on ? '' : undefined}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
              </Link>
            );
          })}

          <span aria-hidden className="mx-0.5 h-5 w-px shrink-0 bg-white/20 dock-sep" />

          <button
            type="button"
            aria-label={playing ? 'Music playing — open player' : 'Open music player'}
            aria-expanded={musicOpen}
            aria-controls="dock-music"
            onClick={openMusic}
            className={btn}
            data-on={musicOpen ? '' : undefined}
          >
            <WaveIcon playing={playing} className="h-4 w-4" />
          </button>

          {LIGHT_MODE_ENABLED && (
            <button
              type="button"
              data-theme-dock=""
              aria-label={light ? 'Switch to dark mode' : 'Switch to light mode'}
              onClick={() => {
                setMusicOpen(false);
                toggleTheme(setLight);
              }}
              className={btn}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={light ? 'moon' : 'sun'}
                  initial={{ opacity: 0, rotate: -60, scale: 0.6 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 60, scale: 0.6 }}
                  transition={{ duration: 0.15 }}
                  className="flex"
                >
                  {light ? (
                    <Moon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
                  ) : (
                    <Sun className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
                  )}
                </motion.span>
              </AnimatePresence>
            </button>
          )}
        </nav>
      </div>
    </div>
  );
}
