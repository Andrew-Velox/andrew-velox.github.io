'use client';

import { useEffect, useRef, useState } from 'react';

const COUNTER_URL =
  'https://count.getloli.com/@mohabbat-portfolio?name=mohabbat-portfolio&theme=booru-lewd&padding=4&offset=0&align=center&scale=1&pixelated=1&darkmode=0';

/** The visitor counter comes from another server and can be slow, so it has a placeholder of its own size. */
export default function VisitorCounter({ className = '' }: { className?: string }) {
  const image = useRef<HTMLImageElement>(null);
  const [done, setDone] = useState(false);
  // It may have arrived before React did, in which case onLoad never fires
  useEffect(() => {
    if (image.current?.complete && image.current.naturalWidth) setDone(true);
  }, []);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={image}
      src={COUNTER_URL}
      alt="Visitor count"
      loading="lazy"
      width={180}
      height={100}
      onLoad={() => setDone(true)}
      onError={() => setDone(true)}
      className={`${done ? '' : 'skeleton rounded-md text-transparent'} ${className}`}
    />
  );
}
