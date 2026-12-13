'use client';

import KoiPond from './koi-pond/KoiPond';
import SeasonProvider from './providers/SeasonProvider';

/** Koi pond banner adapted from https://github.com/im-shadowpool/my-portfolio. */
export default function InteractiveKoiBanner() {
  return (
    <SeasonProvider>
      <KoiPond />
    </SeasonProvider>
  );
}
