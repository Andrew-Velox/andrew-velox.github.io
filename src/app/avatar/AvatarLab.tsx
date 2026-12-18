'use client';

import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import SketchAvatar from '../../components/SketchAvatar';

/** The avatar large, and at the sizes it may end up at on the site, each drawing itself on together */
export default function AvatarLab() {
  const [run, setRun] = useState(0);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col items-center justify-center gap-10 px-6 py-24">
      <SketchAvatar key={`large-${run}`} className="h-[min(64vh,560px)] w-auto text-white/90" />

      <div className="flex items-end gap-8 text-white/90">
        <SketchAvatar key={`m-${run}`} className="h-28 w-auto" weight={1.4} />
        <SketchAvatar key={`s-${run}`} className="h-16 w-auto" weight={1.9} />
        <div className="h-12 w-12 overflow-hidden rounded-full border border-white/15">
          <SketchAvatar key={`xs-${run}`} className="h-full w-full origin-[54%_50%] scale-[1.9]" weight={2.4} />
        </div>
      </div>

      <button
        type="button"
        onClick={() => setRun((n) => n + 1)}
        className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/10 px-4 text-sm text-white/70 transition-colors duration-150 hover:border-white/20 hover:text-white"
      >
        <RotateCcw className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        Draw again
      </button>
    </main>
  );
}
