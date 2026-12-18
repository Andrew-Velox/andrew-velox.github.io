'use client';

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import ProfileImage from './ProfileImage';
import { WINK_EVENT } from './AvatarFluff';
import { sound } from '../lib/sound';
import { markTried } from '../lib/hints';
import DoodleHint from './ui/DoodleHint';

// The site's own background (body in globals.css), used when the card isn't tinted from the banner
const PAGE_BG = '#101010';
import InteractiveKoiBanner from './InteractiveKoiBanner';

export default function ProfileCard({
  bio,
  children,
  className,
}: {
  bio?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  const bg = PAGE_BG;
  // The hand is raised while the mouse or keyboard is on it, or for as long as a tap's sound lasts
  const [stickerUp, setStickerUp] = useState(false);
  const mouseOn = useRef(false);
  const lower = useRef<number>(undefined);
  const reduceMotion = useReducedMotion();

  const cheer = () => {
    setStickerUp(true);
    sound.victory();
    window.clearTimeout(lower.current);
    lower.current = window.setTimeout(() => !mouseOn.current && setStickerUp(false), 900);
  };

  useEffect(() => () => window.clearTimeout(lower.current), []);

  return (
    <section
      className={`mx-auto w-full max-w-3xl transition-colors duration-700 ${className ?? ''}`}
      style={{ backgroundColor: bg }}
    >
      <div className="relative">
        <InteractiveKoiBanner />
        <DoodleHint id="koi" point="up-left" delay={2500} className="right-4 top-[17%] sm:top-auto sm:bottom-3 sm:right-6">
          tap the water to feed the koi
        </DoodleHint>
      </div>

      <div className="relative px-4 pb-24 transition-[padding] duration-500 ease-out sm:px-0">
        {/* Avatar overlapping the banner's bottom edge, with a card-colored
            ring cutting into the banner like Discord */}
        <div
          className="-mt-[84px] sm:-mt-[76px] w-fit mx-auto sm:ml-8 sm:mr-0 rounded-full p-1.5 sm:p-2 transition-[background-color,margin,padding] duration-500 ease-out"
          style={{ backgroundColor: bg }}
        >
          <ProfileImage
            src="/images/profile/prof.jpg"
            alt="Mohabbat"
            decoration="fluff"
            className="w-[136px] h-[136px] rounded-full object-cover shadow-xl transition-[width,height] duration-500 ease-out"
          />
        </div>

        {/* Identity */}
        <div className="relative z-10 mt-3 font-mono text-center sm:text-left">
          {/* On small screens the sticker hangs off the name (absolute), so the name alone is what is centred; from sm up it sits beside it as before */}
          <div className="relative mx-auto flex w-fit items-center gap-2 sm:mx-0">
            <h1 className="text-2xl sm:text-3xl font-semibold text-white transition-[font-size,line-height] duration-500 ease-out">Mohabbat</h1>
            {/* Victory-hand sticker from Shivam Singh Mer's portfolio repo */}
            <button
              type="button"
              aria-label="Play victory sound and wink"
              className="absolute left-full top-1/2 ml-2 inline-flex h-7 w-7 -translate-y-1/2 shrink-0 cursor-pointer items-center justify-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 sm:static sm:ml-0 sm:h-8 sm:w-8 sm:translate-y-0"
              onPointerEnter={(event) => {
                if (event.pointerType !== 'mouse') return;
                mouseOn.current = true;
                cheer();
              }}
              onPointerLeave={(event) => {
                if (event.pointerType !== 'mouse') return;
                mouseOn.current = false;
                setStickerUp(false);
              }}
              onFocus={(event) => event.currentTarget.matches(':focus-visible') && setStickerUp(true)}
              onBlur={() => setStickerUp(false)}
              onClick={() => {
                cheer();
                // The fluffy face on the profile picture winks back
                window.dispatchEvent(new Event(WINK_EVENT));
                markTried('wink');
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/stickers/peace-hand.svg"
                alt=""
                width={24}
                height={25}
                draggable={false}
                className="h-6 w-6 object-contain sm:h-7 sm:w-7"
                style={{
                  transform: stickerUp && !reduceMotion ? 'scale(1.2)' : 'scale(1)',
                  transition: reduceMotion ? 'none' : 'transform 200ms ease-out',
                }}
              />
            </button>
            <DoodleHint id="wink" point="down-left" delay={9500} className="bottom-[70%] left-full ml-9 sm:ml-0">
              tap me
            </DoodleHint>
          </div>
          <p className="mt-1 text-sm sm:text-base text-white/60">Software Engineer.</p>
          {bio && (
            <div className="mt-4 max-w-2xl space-y-3 font-sans text-sm leading-relaxed text-white/75 sm:text-base">
              {typeof bio === 'string' ? <p>{bio}</p> : bio}
            </div>
          )}
        </div>

        {children && <div className="mt-8">{children}</div>}
      </div>
    </section>
  );
}
