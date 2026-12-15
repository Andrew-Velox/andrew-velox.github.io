'use client';

import ProfileImage from './ProfileImage';

// The site's own background (body in globals.css), used when the card isn't tinted from the banner
const PAGE_BG = '#101010';
import InteractiveKoiBanner from './InteractiveKoiBanner';

export default function ProfileCard({
  bio,
  children,
  className,
}: {
  bio?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const bg = PAGE_BG;

  return (
    <section
      className={`mx-auto w-full max-w-3xl transition-colors duration-700 ${className ?? ''}`}
      style={{ backgroundColor: bg }}
    >
      <InteractiveKoiBanner />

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
            enableOrbGyro
            orbScale={170}
            className="w-[136px] h-[136px] rounded-full object-cover shadow-xl transition-[width,height] duration-500 ease-out"
          />
        </div>

        {/* Identity */}
        <div className="mt-3 font-mono text-center sm:text-left">
          <div className="flex items-center justify-center sm:justify-start gap-2">
            <h1 className="text-2xl sm:text-3xl font-semibold text-white transition-[font-size,line-height] duration-500 ease-out">Mohabbat</h1>
          </div>
          <p className="mt-1 text-sm sm:text-base text-white/60">Software Engineer.</p>
          {bio && (
            <p className="mt-4 max-w-2xl font-sans text-sm sm:text-base leading-relaxed text-white/75">{bio}</p>
          )}
        </div>

        {children && <div className="mt-8">{children}</div>}
      </div>
    </section>
  );
}
