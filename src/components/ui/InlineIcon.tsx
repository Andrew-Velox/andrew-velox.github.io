import type { CSSProperties, ComponentType } from 'react';

export type IconMotion = 'wiggle' | 'bounce' | 'jump' | 'spin' | 'tilt' | 'shake';

/** A small coloured icon set inside a sentence, a little tilted, that does a playful move when pointed at */
export default function InlineIcon({
  icon: Icon,
  color,
  tilt = 0,
  motion = 'wiggle',
}: {
  icon: ComponentType<{ className?: string }>;
  color: string;
  tilt?: number;
  motion?: IconMotion;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-icon inline-icon-${motion}`}
      style={{ color, '--tilt': `${tilt}deg` } as CSSProperties}
    >
      <Icon className="h-full w-full" />
    </span>
  );
}
